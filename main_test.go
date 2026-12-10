package main

import (
	"net/http/httptest"
	"strings"

	"testing"
)

func TestCabecalhos(t *testing.T) {
	h := servidor()
	r := httptest.NewRequest("GET", "http://127.0.0.1:47821/", nil)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 200 || w.Header().Get("Content-Security-Policy") == "" {
		t.Fatal("pagina", w.Code)
	}
	if !strings.Contains(w.Header().Get("Content-Security-Policy"), "connect-src 'self' https://api.github.com;") {
		t.Fatal("o aviso de versão nova precisa consultar a API do GitHub")
	}
	for u, ok := range map[string]bool{
		"https://github.com/lucasrmonteiro07/aurora-rig/releases/tag/v1.8.0":    true,
		"https://github.com/lucasrmonteiro07/aurora-rig/":                       false,
		"https://github.com/lucasrmonteiro07/aurora-rig/../../outro/repo":       false,
		"https://github.com/lucasrmonteiro07/aurora-rig/%2e%2e/outro":           false,
		"https://github.com/outro/repo":                                         false,
		"https://evil.example/https://github.com/lucasrmonteiro07/aurora-rig/x": false,
		"https://github.com/lucasrmonteiro07/aurora-rig/x\" & calc":             false,
	} {
		if linkPermitido(u) != ok {
			t.Fatal("link", u)
		}
	}
	r = httptest.NewRequest("GET", "http://evil.example:47821/", nil)
	w = httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatal("host estranho", w.Code)
	}
	r = httptest.NewRequest("POST", "http://127.0.0.1:47821/", nil)
	w = httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 405 {
		t.Fatal("post", w.Code)
	}
}
