package main

import (
	"archive/zip"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

func (p *Processor) processInstagram(ctx context.Context, j Job, dir string) (Result, error) {
	result := Result{ID: j.ID, WorkerID: j.WorkerID, LeaseToken: j.LeaseToken}
	resolved, err := resolveInstagramDownloadGram(ctx, p.ProxyURL, j.URL)
	if err != nil {
		msg := strings.ToLower(err.Error())
		if strings.Contains(msg, "login") || strings.Contains(msg, "private") || strings.Contains(msg, "cookie") {
			return result, errors.New("blocked")
		}
		if strings.Contains(msg, "could not find") || strings.Contains(msg, "no media") || strings.Contains(msg, "api error") {
			return result, errors.New("blocked")
		}
		return result, errors.New("blocked")
	}
	maxItems := j.MaxItems
	if maxItems < 1 {
		maxItems = 1
	}
	if len(resolved.Items) > maxItems {
		return result, errors.New("too_many_items")
	}
	if j.Kind == "probe" {
		return p.instagramProbe(ctx, resolved)
	}
	return p.instagramDownload(ctx, j, dir, resolved)
}

func mediaURL(item instagramMediaItem) string {
	if item.SourceURL != "" {
		return item.SourceURL
	}
	return item.DownloadURL
}

func headMediaMeta(ctx context.Context, proxyURL, mediaURL string) (size int64, contentType string) {
	if !strings.HasPrefix(strings.ToLower(mediaURL), "https://") {
		return 0, ""
	}
	client, err := proxyHTTPClient(proxyURL, 12*time.Second)
	if err != nil {
		return 0, ""
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodHead, mediaURL, nil)
	if err != nil {
		return 0, ""
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")
	req.Header.Set("Referer", "https://www.instagram.com/")
	resp, err := client.Do(req)
	if err != nil {
		return 0, ""
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return 0, ""
	}
	contentType = strings.ToLower(strings.TrimSpace(resp.Header.Get("Content-Type")))
	if cl := strings.TrimSpace(resp.Header.Get("Content-Length")); cl != "" {
		if n, e := strconv.ParseInt(cl, 10, 64); e == nil && n > 0 {
			return n, contentType
		}
	}
	return 0, contentType
}

func (p *Processor) instagramProbe(ctx context.Context, resolved instagramResolveResult) (Result, error) {
	result := Result{ID: "", WorkerID: "", LeaseToken: ""}
	title := "Instagram @" + resolved.Shortcode
	if resolved.Kind == "carousel" {
		title = fmt.Sprintf("Instagram carousel · %d items", len(resolved.Items))
	}
	thumb := ""
	for _, item := range resolved.Items {
		if item.ThumbnailURL != "" {
			thumb = item.ThumbnailURL
			break
		}
		if item.Type == "image" {
			if u := mediaURL(item); u != "" {
				thumb = u
				break
			}
		}
	}
	formats := make([]map[string]any, 0, 2)
	if len(resolved.Items) > 1 {
		var total int64
		for _, item := range resolved.Items {
			if size, _ := headMediaMeta(ctx, p.ProxyURL, mediaURL(item)); size > 0 {
				total += size
			}
		}
		row := map[string]any{
			"format_id": "igzip",
			"ext":       "zip",
			"width":     1080,
			"height":    1080,
			"vcodec":    "igzip",
			"acodec":    "none",
			"tbr":       1,
		}
		if total > 0 {
			row["filesize"] = total
		}
		formats = append(formats, row)
	} else {
		item := resolved.Items[0]
		ext := extensionForItem(item)
		size, contentType := headMediaMeta(ctx, p.ProxyURL, mediaURL(item))
		if strings.Contains(contentType, "png") {
			ext = "png"
		} else if strings.Contains(contentType, "webp") {
			ext = "webp"
		} else if strings.Contains(contentType, "gif") {
			ext = "gif"
		} else if strings.Contains(contentType, "jpeg") || strings.Contains(contentType, "jpg") {
			ext = "jpg"
		}
		if item.Type == "video" {
			row := map[string]any{
				"format_id": "igvid",
				"ext":       ext,
				"width":     1080,
				"height":    1080,
				"vcodec":    "avc1",
				"acodec":    "mp4a.40.2",
				"tbr":       1,
			}
			if size > 0 {
				row["filesize"] = size
			}
			formats = append(formats, row)
		} else {
			row := map[string]any{
				"format_id": "igimg",
				"ext":       ext,
				"width":     1080,
				"height":    1080,
				"vcodec":    "igimg",
				"acodec":    "none",
				"tbr":       1,
			}
			if size > 0 {
				row["filesize"] = size
			}
			formats = append(formats, row)
			if thumb == "" {
				thumb = mediaURL(item)
			}
		}
	}
	result.OK = true
	result.Title = truncate(title, 250)
	result.Thumbnail = truncate(thumb, 2048)
	result.ItemCount = len(resolved.Items)
	result.Formats = formats
	return result, nil
}

func (p *Processor) instagramDownload(ctx context.Context, j Job, dir string, resolved instagramResolveResult) (Result, error) {
	result := Result{ID: j.ID, WorkerID: j.WorkerID, LeaseToken: j.LeaseToken}
	selector := j.FormatSelector
	if selector == "" {
		return result, errors.New("no_format")
	}
	client, err := proxyHTTPClient(p.ProxyURL, 3*time.Minute)
	if err != nil {
		return result, err
	}
	if p.Heavy != nil {
		select {
		case p.Heavy <- struct{}{}:
			defer func() { <-p.Heavy }()
		case <-ctx.Done():
			return result, ctx.Err()
		}
	}

	var paths []string
	var total int64
	switch selector {
	case "igzip":
		if len(resolved.Items) < 2 {
			return result, errors.New("no_format")
		}
		for i, item := range resolved.Items {
			path, size, e := downloadInstagramItem(ctx, client, dir, fmt.Sprintf("%s-%02d", j.ID, i+1), item, j.MaxBytes-total)
			if e != nil {
				return result, e
			}
			total += size
			if total > j.MaxBytes {
				return result, errors.New("too_big")
			}
			paths = append(paths, path)
		}
		zipPath := filepath.Join(dir, j.ID+".zip")
		if e := writeZipArchive(zipPath, paths); e != nil {
			return result, e
		}
		return p.finishInstagramUpload(ctx, j, result, zipPath, "zip", nil)
	case "igvid", "igimg":
		if len(resolved.Items) != 1 {
			// Prefer first matching type when re-resolved count drifts.
			item := resolved.Items[0]
			for _, candidate := range resolved.Items {
				if selector == "igvid" && candidate.Type == "video" {
					item = candidate
					break
				}
				if selector == "igimg" && candidate.Type == "image" {
					item = candidate
					break
				}
			}
			resolved.Items = []instagramMediaItem{item}
		}
		item := resolved.Items[0]
		if selector == "igvid" && item.Type != "video" {
			return result, errors.New("no_format")
		}
		if selector == "igimg" && item.Type != "image" {
			return result, errors.New("no_format")
		}
		path, _, e := downloadInstagramItem(ctx, client, dir, j.ID, item, j.MaxBytes)
		if e != nil {
			return result, e
		}
		ext := extensionForItem(item)
		if j.Extension != "" && j.Extension != ext && !(j.Extension == "jpg" && ext == "jpeg") {
			// Prefer worker/API agreed extension when compatible; rename if needed.
			if j.Extension == "jpeg" && ext == "jpg" {
				ext = "jpeg"
			} else if slicesContainsExt(j.Extension) {
				target := filepath.Join(dir, j.ID+"."+j.Extension)
				if e := os.Rename(path, target); e == nil {
					path = target
					ext = j.Extension
				}
			}
		}
		if j.DeliveryMode == "audio" {
			if item.Type != "video" {
				return result, errors.New("no_audio")
			}
			target := filepath.Join(dir, j.ID+"-selected."+j.Extension)
			a := []string{"-nostdin", "-v", "error", "-protocol_whitelist", "file,pipe", "-i", path, "-map", "0:a:0", "-vn", "-c:a", "copy", "-map_metadata", "-1", "-threads", "1", "-y", target}
			if _, e := runCommand(ctx, dir, p.FFmpeg, a, 2*time.Minute, 64*1024); e != nil {
				return result, errors.New("no_audio")
			}
			_ = os.Remove(path)
			path = target
			ext = j.Extension
		}
		var duration *float64
		if item.Type == "video" && j.DeliveryMode != "audio" {
			command, e := runCommand(ctx, dir, p.FFprobe, []string{"-v", "error", "-protocol_whitelist", "file,pipe", "-show_entries", "stream=codec_type,width,height:format=duration,format_name", "-of", "json", path}, 20*time.Second, 64*1024)
			if e == nil {
				if d, ve := verifyMedia([]byte(command.Stdout), j); ve == nil {
					duration = &d
				}
			}
			// Instagram CDN files are already the selected media; soft-fail probe mismatches for images mixed in.
		}
		if item.Type == "image" {
			info, e := os.Stat(path)
			if e != nil || info.Size() < 1 || info.Size() > j.MaxBytes {
				return result, errors.New("too_big")
			}
			if strings.TrimPrefix(filepath.Ext(path), ".") != ext && filepath.Ext(path) != "" {
				ext = strings.TrimPrefix(filepath.Ext(path), ".")
			}
		}
		return p.finishInstagramUpload(ctx, j, result, path, ext, duration)
	default:
		return result, errors.New("no_format")
	}
}

func slicesContainsExt(ext string) bool {
	for _, e := range extensions {
		if e == ext {
			return true
		}
	}
	return false
}

func downloadInstagramItem(ctx context.Context, client *http.Client, dir, stem string, item instagramMediaItem, remaining int64) (string, int64, error) {
	if remaining < 1 {
		return "", 0, errors.New("too_big")
	}
	url := item.SourceURL
	if url == "" {
		url = item.DownloadURL
	}
	if !strings.HasPrefix(strings.ToLower(url), "https://") {
		return "", 0, errors.New("blocked")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return "", 0, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")
	req.Header.Set("Referer", "https://www.instagram.com/")
	resp, err := client.Do(req)
	if err != nil {
		return "", 0, errors.New("blocked")
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", 0, errors.New("blocked")
	}
	ext := extensionForItem(item)
	path := filepath.Join(dir, stem+"."+ext)
	f, err := os.OpenFile(path, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if err != nil {
		return "", 0, err
	}
	written, err := io.Copy(f, io.LimitReader(resp.Body, remaining+1))
	closeErr := f.Close()
	if err != nil {
		return "", 0, err
	}
	if closeErr != nil {
		return "", 0, closeErr
	}
	if written < 1 || written > remaining {
		_ = os.Remove(path)
		return "", 0, errors.New("too_big")
	}
	return path, written, nil
}

func writeZipArchive(zipPath string, files []string) error {
	f, err := os.OpenFile(zipPath, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer f.Close()
	zw := zip.NewWriter(f)
	for _, path := range files {
		info, err := os.Stat(path)
		if err != nil {
			_ = zw.Close()
			return err
		}
		header, err := zip.FileInfoHeader(info)
		if err != nil {
			_ = zw.Close()
			return err
		}
		header.Name = filepath.Base(path)
		header.Method = zip.Deflate
		w, err := zw.CreateHeader(header)
		if err != nil {
			_ = zw.Close()
			return err
		}
		in, err := os.Open(path)
		if err != nil {
			_ = zw.Close()
			return err
		}
		_, err = io.Copy(w, in)
		_ = in.Close()
		if err != nil {
			_ = zw.Close()
			return err
		}
	}
	if err := zw.Close(); err != nil {
		return err
	}
	return f.Sync()
}

func (p *Processor) finishInstagramUpload(ctx context.Context, j Job, result Result, path, ext string, duration *float64) (Result, error) {
	info, err := os.Stat(path)
	if err != nil || !info.Mode().IsRegular() || info.Size() < 1 || info.Size() > j.MaxBytes {
		return result, errors.New("too_big")
	}
	if j.Extension != "" && j.Extension != ext && !(ext == "jpeg" && j.Extension == "jpg") && !(ext == "jpg" && j.Extension == "jpeg") {
		// Keep agreed extension when only synonym mismatch.
		if j.Extension == "zip" && ext == "zip" {
			// ok
		} else if j.Extension != ext {
			ext = j.Extension
		}
	}
	key := "fetch/" + j.ID + "-" + newID()
	uploadCtx, stop := context.WithTimeout(ctx, 2*time.Minute)
	defer stop()
	if err = p.Upload(uploadCtx, key, path, info.Size()); err != nil {
		return result, err
	}
	result.OK = true
	result.ObjectKey = key
	result.Bytes = info.Size()
	result.Extension = ext
	result.Duration = duration
	return result, nil
}
