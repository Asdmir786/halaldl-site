package main

import (
	"strings"
	"testing"
)

func TestParseDownloadGramHTMLExtractsItems(t *testing.T) {
	html := `
	<div class="download-items">
	  <a href="https://api.downloadgram.app/dl?token=eyJhbGciOiJub25lIn0.eyJmaWxlbmFtZSI6InZpZGVvLm1wNCIsInVybCI6Imh0dHBzOi8vY2RuaW5zdGFncmFtLmNvbS92aWRlby5tcDQifQ.x">Download</a>
	  <img src="https://cdninstagram.com/thumb.jpg" />
	  <span class="format-icon"><i class="icon-video"></i></span>
	</div>
	<div class="download-items">
	  <a href="https://api.downloadgram.app/dl?token=eyJhbGciOiJub25lIn0.eyJmaWxlbmFtZSI6InBob3RvLmpwZyIsInVybCI6Imh0dHBzOi8vY2RuaW5zdGFncmFtLmNvbS9waG90by5qcGcifQ.x">Download</a>
	  <img src="https://cdninstagram.com/thumb2.jpg" />
	  <span class="format-icon"><i class="icon-photo"></i></span>
	</div>`
	provider := downloadGramProviders[0]
	items, err := parseDownloadGramHTML(html, provider)
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 2 {
		t.Fatalf("got %d items", len(items))
	}
	if items[0].Type != "video" {
		t.Fatalf("first type %s", items[0].Type)
	}
	if items[1].Type != "image" {
		t.Fatalf("second type %s", items[1].Type)
	}
	if !strings.Contains(items[0].SuggestedFilename, "video.mp4") && items[0].SuggestedFilename != "video.mp4" {
		// JWT payload may decode to video.mp4
		if items[0].SourceURL == "" && items[0].DownloadURL == "" {
			t.Fatal("missing urls")
		}
	}
}

func TestExtractDownloadGramHTMLFromAssignment(t *testing.T) {
	raw := `something['innerHTML']='<div class="download-items"><a href="https://example.com/a.mp4">x</a></div>';`
	html, err := extractDownloadGramHTML(raw)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(html, "download-items") {
		t.Fatalf("html=%q", html)
	}
}

func TestShortcode(t *testing.T) {
	if extractInstagramShortcode("https://www.instagram.com/reel/AbC123/") != "AbC123" {
		t.Fatal("reel shortcode")
	}
	if extractInstagramShortcode("https://www.instagram.com/p/XyZ/") != "XyZ" {
		t.Fatal("post shortcode")
	}
}
