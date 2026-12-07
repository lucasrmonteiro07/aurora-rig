package main

import (
	"net/http/httptest"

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
