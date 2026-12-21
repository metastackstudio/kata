// Package mcpicon shares Kata's public mark between MCP metadata and listeners.
package mcpicon

import (
	"bytes"
	_ "embed"
	"encoding/base64"
	"net/http"
	"sync"
	"time"

	"go.kenn.io/kata/assets/icons"
)

// iconPNG is the canonical website favicon rendered at 256x256.
// Regenerate from the repository root with scripts/generate-icons.sh.
//
//go:embed assets/icon.png
var iconPNG []byte

var sourceOnce = sync.OnceValue(func() string {
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(iconPNG)
})

// Source returns a data URI usable by both stdio and HTTP clients without a public URL.
func Source() string {
	return sourceOnce()
}

// RegisterRoutes serves the public MCP image outside MCP bearer authentication.
func RegisterRoutes(mux *http.ServeMux) {
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "image/png")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "public, max-age=86400")
		http.ServeContent(w, r, "icon.png", time.Time{}, bytes.NewReader(iconPNG))
	})
	mux.Handle("GET /icon.png", handler)
}

// RegisterFavicon serves the standalone MCP listener's existing favicon route.
// Daemons with a UI serve the same file from the web distribution instead.
func RegisterFavicon(mux *http.ServeMux) {
	mux.HandleFunc("GET /favicon.ico", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "image/x-icon")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "public, max-age=86400")
		http.ServeContent(w, r, "favicon.ico", time.Time{}, bytes.NewReader(icons.Favicon))
	})
}
