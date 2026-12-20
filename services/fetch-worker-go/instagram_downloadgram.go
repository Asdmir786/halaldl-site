package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type downloadGramProvider struct {
	ID                   string
	Label                string
	Endpoint             string
	Referer              string
	Origin               string
	FormFields           map[string]string
	TokenMode            string
	ResultBlockSelectors []string
}

type instagramMediaItem struct {
	ID                 string
	Index              int
	Type               string // image | video
	DownloadURL        string
	ThumbnailURL       string
	SourceURL          string
	SuggestedFilename  string
	Provider           string
}

type instagramResolveResult struct {
	ProviderInstance string
	SourceURL        string
	Shortcode        string
	Kind             string // single | carousel
	Items            []instagramMediaItem
}

var downloadGramProviders = []downloadGramProvider{
	{
		ID: "downloadgram-app", Label: "DownloadGram App",
		Endpoint: "https://api.downloadgram.app/media",
		Referer:  "https://www.downloadgram.app/", Origin: "https://www.downloadgram.app",
		FormFields: map[string]string{}, TokenMode: "jwt-query",
		ResultBlockSelectors: []string{".download-items"},
	},
	{
		ID: "downloadgram-org", Label: "DownloadGram Org",
		Endpoint: "https://api.downloadgram.org/media",
		Referer:  "https://downloadgram.org/", Origin: "https://downloadgram.org",
		FormFields: map[string]string{"v": "3"}, TokenMode: "jwt-query",
		ResultBlockSelectors: []string{".download-items", ".dlsection", "#downloadhere"},
	},
}

var (
	rePushAlert     = regexp.MustCompile(`pushAlert\('((?:\\'|[^'])*)'\)`)
	reInnerHTML     = regexp.MustCompile(`(?:\['innerHTML'\]|\.innerHTML|\.html)\s*=\s*'((?:\\'|[^'])*)'`)
	reInnerHTMLDbl  = regexp.MustCompile(`(?:\['innerHTML'\]|\.innerHTML|\.html)\s*=\s*"((?:\\"|[^"])*)"`)
	reBlockSplit    = regexp.MustCompile(`(?i)<(?:div|section|li|article)[^>]*(?:class|id)=["'][^"']*(?:download-items|dlsection|downloadhere)[^"']*["'][^>]*>`)
	reHref          = regexp.MustCompile(`(?i)<a[^>]+href=["']([^"']+)["']`)
	reImgSrc        = regexp.MustCompile(`(?i)<img[^>]+src=["']([^"']+)["']`)
	reIconClass     = regexp.MustCompile(`(?i)<i[^>]+class=["']([^"']+)["']`)
	reCloseDiv      = regexp.MustCompile(`(?i)</(?:div|section|li|article)>`)
)

func proxyHTTPClient(proxyURL string, timeout time.Duration) (*http.Client, error) {
	u, err := url.Parse(proxyURL)
	if err != nil || proxyURL == "" {
		return nil, fmt.Errorf("proxy_required")
	}
	return &http.Client{
		Timeout: timeout,
		Transport: &http.Transport{
			Proxy:                 http.ProxyURL(u),
			MaxIdleConns:          4,
			IdleConnTimeout:       30 * time.Second,
			TLSHandshakeTimeout:   10 * time.Second,
			ResponseHeaderTimeout: 30 * time.Second,
			ForceAttemptHTTP2:     true,
		},
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 5 {
				return errors.New("too_many_redirects")
			}
			if req.URL.Scheme != "https" {
				return errors.New("https_only")
			}
			return nil
		},
	}, nil
}

func resolveInstagramDownloadGram(ctx context.Context, proxyURL, sourceURL string) (instagramResolveResult, error) {
	if !isInstagramURL(sourceURL) {
		return instagramResolveResult{}, errors.New("unsupported")
	}
	client, err := proxyHTTPClient(proxyURL, 45*time.Second)
	if err != nil {
		return instagramResolveResult{}, err
	}
	var last error
	for _, provider := range downloadGramProviders {
		items, e := resolveWithProvider(ctx, client, provider, sourceURL)
		if e != nil {
			last = e
			continue
		}
		if len(items) == 0 {
			last = fmt.Errorf("%s returned no media", provider.Label)
			continue
		}
		kind := "single"
		if len(items) > 1 {
			kind = "carousel"
		}
		return instagramResolveResult{
			ProviderInstance: provider.ID,
			SourceURL:        sourceURL,
			Shortcode:        extractInstagramShortcode(sourceURL),
			Kind:             kind,
			Items:            items,
		}, nil
	}
	if last == nil {
		last = errors.New("blocked")
	}
	return instagramResolveResult{}, last
}

func resolveWithProvider(ctx context.Context, client *http.Client, provider downloadGramProvider, sourceURL string) ([]instagramMediaItem, error) {
	form := url.Values{}
	form.Set("url", sourceURL)
	form.Set("lang", "en")
	for k, v := range provider.FormFields {
		form.Set(k, v)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, provider.Endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8")
	req.Header.Set("Accept", "*/*")
	req.Header.Set("Origin", provider.Origin)
	req.Header.Set("Referer", provider.Referer)
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")
	req.Header.Set("X-Requested-With", "XMLHttpRequest")
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return nil, err
	}
	text := string(body)
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("%s status %d", provider.Label, resp.StatusCode)
	}
	html, err := extractDownloadGramHTML(text)
	if err != nil {
		return nil, err
	}
	return parseDownloadGramHTML(html, provider)
}

func extractDownloadGramHTML(responseText string) (string, error) {
	trimmed := strings.TrimSpace(responseText)
	if strings.HasPrefix(trimmed, "{") && strings.HasSuffix(trimmed, "}") {
		var payload struct {
			Error   any `json:"error"`
			Message any `json:"message"`
		}
		if json.Unmarshal([]byte(trimmed), &payload) == nil {
			detail := ""
			if s, ok := payload.Message.(string); ok {
				detail = s
			} else if s, ok := payload.Error.(string); ok {
				detail = s
			}
			if detail != "" {
				return "", fmt.Errorf("DownloadGram API error: %s", detail)
			}
		}
	}
	if m := rePushAlert.FindStringSubmatch(responseText); len(m) == 2 {
		alert := decodeJSString(m[1], '\'')
		if strings.TrimSpace(alert) != "" {
			return "", errors.New(alert)
		}
	}
	if strings.HasPrefix(trimmed, "<") {
		return trimmed, nil
	}
	if m := reInnerHTML.FindStringSubmatch(responseText); len(m) == 2 {
		return decodeJSString(m[1], '\''), nil
	}
	if m := reInnerHTMLDbl.FindStringSubmatch(responseText); len(m) == 2 {
		return decodeJSString(m[1], '"'), nil
	}
	return "", errors.New("Could not find DownloadGram HTML payload.")
}

func decodeJSString(raw string, quote rune) string {
	var out strings.Builder
	for i := 0; i < len(raw); i++ {
		ch := raw[i]
		if ch != '\\' {
			out.WriteByte(ch)
			continue
		}
		if i+1 >= len(raw) {
			out.WriteByte('\\')
			continue
		}
		next := raw[i+1]
		switch next {
		case 'x':
			if i+3 < len(raw) {
				if v, e := strconv.ParseUint(raw[i+2:i+4], 16, 8); e == nil {
					out.WriteByte(byte(v))
					i += 3
					continue
				}
			}
		case 'u':
			if i+5 < len(raw) {
				if v, e := strconv.ParseUint(raw[i+2:i+6], 16, 16); e == nil {
					out.WriteRune(rune(v))
					i += 5
					continue
				}
			}
		case 'n':
			out.WriteByte('\n')
			i++
			continue
		case 'r':
			out.WriteByte('\r')
			i++
			continue
		case 't':
			out.WriteByte('\t')
			i++
			continue
		case '\\', '\'', '"':
			out.WriteByte(next)
			i++
			continue
		}
		out.WriteByte(next)
		i++
	}
	_ = quote
	return out.String()
}

func parseDownloadGramHTML(html string, provider downloadGramProvider) ([]instagramMediaItem, error) {
	blocks := splitDownloadGramBlocks(html)
	if len(blocks) == 0 {
		// Fall back to whole document if selectors did not split cleanly.
		blocks = []string{html}
	}
	items := make([]instagramMediaItem, 0, len(blocks))
	seen := map[string]bool{}
	for _, block := range blocks {
		hrefMatch := reHref.FindStringSubmatch(block)
		if len(hrefMatch) < 2 {
			continue
		}
		normalized := normalizeDownloadGramURL(hrefMatch[1], provider.Origin)
		if normalized == "" {
			continue
		}
		resolved := resolveProviderDownloadURL(normalized, provider)
		if seen[resolved.DownloadURL] {
			continue
		}
		seen[resolved.DownloadURL] = true
		thumb := ""
		if m := reImgSrc.FindStringSubmatch(block); len(m) == 2 {
			thumb = normalizeDownloadGramURL(m[1], provider.Origin)
		}
		iconClass := ""
		if m := reIconClass.FindStringSubmatch(block); len(m) == 2 {
			iconClass = m[1]
		}
		mediaType := inferMediaType(resolved.DownloadURL, iconClass, resolved.SourceURL, resolved.SuggestedFilename)
		idx := len(items)
		items = append(items, instagramMediaItem{
			ID:                buildItemID(resolved.DownloadURL, idx),
			Index:             idx,
			Type:              mediaType,
			DownloadURL:       resolved.DownloadURL,
			ThumbnailURL:      thumb,
			SourceURL:         resolved.SourceURL,
			SuggestedFilename: resolved.SuggestedFilename,
			Provider:          provider.ID,
		})
	}
	return items, nil
}

func splitDownloadGramBlocks(html string) []string {
	indexes := reBlockSplit.FindAllStringIndex(html, -1)
	if len(indexes) == 0 {
		return nil
	}
	var blocks []string
	for i, loc := range indexes {
		start := loc[0]
		end := len(html)
		if i+1 < len(indexes) {
			end = indexes[i+1][0]
		}
		chunk := html[start:end]
		// Trim at a reasonable close if present.
		if m := reCloseDiv.FindStringIndex(chunk[len(loc[0]-start):]); m != nil {
			// keep full chunk; regex split is enough for href extraction
		}
		blocks = append(blocks, chunk)
	}
	return blocks
}

func normalizeDownloadGramURL(raw, baseURL string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || trimmed == "#" || strings.HasPrefix(strings.ToLower(trimmed), "javascript:") {
		return ""
	}
	u, err := url.Parse(trimmed)
	if err != nil {
		return ""
	}
	base, err := url.Parse(baseURL)
	if err != nil {
		return ""
	}
	resolved := base.ResolveReference(u)
	if resolved.Scheme != "http" && resolved.Scheme != "https" {
		return ""
	}
	host := strings.ToLower(resolved.Hostname())
	if host == "tauri.localhost" || host == "asset.localhost" {
		return ""
	}
	return resolved.String()
}

func inferMediaType(downloadURL, iconClass, sourceURL, filename string) string {
	lowerIcon := strings.ToLower(iconClass)
	if strings.Contains(lowerIcon, "video") {
		return "video"
	}
	if strings.Contains(lowerIcon, "photo") || strings.Contains(lowerIcon, "image") {
		return "image"
	}
	blob := strings.ToLower(filename + " " + sourceURL + " " + downloadURL)
	if regexp.MustCompile(`\.(mp4|mov|webm)(\b|$)`).MatchString(blob) {
		return "video"
	}
	if regexp.MustCompile(`\.(jpe?g|png|webp|gif)(\b|$)`).MatchString(blob) {
		return "image"
	}
	return "image"
}

type resolvedDownload struct {
	DownloadURL       string
	SourceURL         string
	SuggestedFilename string
}

func resolveProviderDownloadURL(downloadURL string, provider downloadGramProvider) resolvedDownload {
	out := resolvedDownload{DownloadURL: downloadURL}
	if provider.TokenMode == "jwt-query" {
		if token := decodeDownloadGramToken(downloadURL); token != nil {
			out.SourceURL = token.URL
			out.SuggestedFilename = token.Filename
			if out.SuggestedFilename == "" {
				out.SuggestedFilename = extractFilenameFromURL(token.URL)
			}
		}
	}
	return out
}

type dgToken struct {
	Filename string `json:"filename"`
	URL      string `json:"url"`
}

func decodeDownloadGramToken(downloadURL string) *dgToken {
	u, err := url.Parse(downloadURL)
	if err != nil {
		return nil
	}
	token := u.Query().Get("token")
	if token == "" {
		return nil
	}
	parts := strings.Split(token, ".")
	if len(parts) < 2 {
		return nil
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		payload, err = base64.URLEncoding.DecodeString(parts[1])
		if err != nil {
			return nil
		}
	}
	var parsed dgToken
	if json.Unmarshal(payload, &parsed) != nil {
		return nil
	}
	return &parsed
}

func extractFilenameFromURL(raw string) string {
	if raw == "" {
		return ""
	}
	u, err := url.Parse(raw)
	if err != nil {
		return ""
	}
	parts := strings.Split(strings.Trim(u.Path, "/"), "/")
	if len(parts) == 0 {
		return ""
	}
	seg, err := url.PathUnescape(parts[len(parts)-1])
	if err != nil {
		return parts[len(parts)-1]
	}
	return seg
}

func buildItemID(downloadURL string, index int) string {
	token := decodeDownloadGramToken(downloadURL)
	preferred := fmt.Sprintf("item-%d", index+1)
	if token != nil {
		if token.Filename != "" {
			preferred = token.Filename
		} else if token.URL != "" {
			preferred = token.URL
		}
	}
	preferred = strings.ToLower(preferred)
	preferred = strings.TrimPrefix(preferred, "https://")
	preferred = strings.TrimPrefix(preferred, "http://")
	re := regexp.MustCompile(`[^a-z0-9]+`)
	preferred = strings.Trim(re.ReplaceAllString(preferred, "-"), "-")
	if preferred == "" {
		return fmt.Sprintf("item-%d", index+1)
	}
	if len(preferred) > 80 {
		preferred = preferred[:80]
	}
	return preferred
}

func isInstagramURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil {
		return false
	}
	host := strings.ToLower(u.Hostname())
	return host == "instagram.com" || strings.HasSuffix(host, ".instagram.com")
}

func extractInstagramShortcode(raw string) string {
	u, err := url.Parse(raw)
	if err != nil {
		return "instagram"
	}
	parts := strings.Split(strings.Trim(u.Path, "/"), "/")
	if len(parts) >= 2 {
		head := strings.ToLower(parts[0])
		if head == "p" || head == "reel" || head == "reels" || head == "tv" {
			return parts[1]
		}
	}
	return "instagram"
}

func extensionForItem(item instagramMediaItem) string {
	name := strings.ToLower(item.SuggestedFilename + " " + item.SourceURL + " " + item.DownloadURL)
	switch {
	case strings.Contains(name, ".mp4"):
		return "mp4"
	case strings.Contains(name, ".mov"):
		return "mov"
	case strings.Contains(name, ".webm"):
		return "webm"
	case strings.Contains(name, ".png"):
		return "png"
	case strings.Contains(name, ".webp"):
		return "webp"
	case strings.Contains(name, ".gif"):
		return "gif"
	case item.Type == "video":
		return "mp4"
	default:
		return "jpg"
	}
}
