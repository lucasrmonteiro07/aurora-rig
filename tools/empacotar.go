//go:build ignore

// Gera os pacotes de uma versão em dist/:
//
//	AuroraRIG.exe                         Windows 10/11 (x64)
//	AuroraRIG-macOS-AppleSilicon.zip      AuroraRIG.app para Macs M1 ou mais novos
//	AuroraRIG-macOS-Intel.zip             AuroraRIG.app para Macs Intel
//	AuroraRIG-Linux-x64.tar.gz            binário, ícone e instalar.sh
//	AuroraRIG-Linux-arm64.tar.gz
//
// Uso (na pasta do projeto): go run tools/empacotar.go
// A versão vem de winres/winres.json. Não precisa de Mac nem de Linux: o Go compila para os dois daqui.
package main

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const dist = "dist"

func main() {
	versao := lerVersao()
	fmt.Println("Aurora RIG", versao)
	must(os.RemoveAll(dist))
	must(os.MkdirAll(dist, 0o755))
	tmp, err := os.MkdirTemp("", "aurora-rig-build")
	must(err)
	defer os.RemoveAll(tmp)

	// Windows: janela WebView2, ícone e versão vindos do rsrc_windows_amd64.syso
	compilar("windows", "amd64", filepath.Join(dist, "AuroraRIG.exe"), "-H windowsgui -s -w")

	for _, m := range []struct{ arch, nome string }{{"arm64", "AppleSilicon"}, {"amd64", "Intel"}} {
		bin := filepath.Join(tmp, "mac-"+m.arch)
		compilar("darwin", m.arch, bin, "-s -w")
		pacoteMac(bin, filepath.Join(dist, "AuroraRIG-macOS-"+m.nome+".zip"), versao)
	}
	for _, arch := range []string{"amd64", "arm64"} {
		bin := filepath.Join(tmp, "linux-"+arch)
		compilar("linux", arch, bin, "-s -w")
		nome := map[string]string{"amd64": "x64", "arm64": "arm64"}[arch]
		pacoteLinux(bin, filepath.Join(dist, "AuroraRIG-Linux-"+nome+".tar.gz"))
	}

	var soma strings.Builder
	arqs, _ := os.ReadDir(dist)
	for _, a := range arqs {
		b, err := os.ReadFile(filepath.Join(dist, a.Name()))
		must(err)
		fmt.Fprintf(&soma, "%X  %s\n", sha256.Sum256(b), a.Name())
	}
	must(os.WriteFile(filepath.Join(dist, "SHA256SUMS.txt"), []byte(soma.String()), 0o644))
	fmt.Print(soma.String())
}

func lerVersao() string {
	b, err := os.ReadFile("winres/winres.json")
	must(err)
	m := regexp.MustCompile(`"product_version":\s*"(\d+\.\d+\.\d+)`).FindSubmatch(b)
	if m == nil {
		must(fmt.Errorf("versão não encontrada em winres/winres.json"))
	}
	return string(m[1])
}

func compilar(goos, goarch, saida, ldflags string) {
	cmd := exec.Command("go", "build", "-trimpath", "-ldflags", ldflags, "-o", saida, ".")
	cmd.Env = append(os.Environ(), "GOOS="+goos, "GOARCH="+goarch, "CGO_ENABLED=0")
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	must(cmd.Run())
	fmt.Println("  compilado", goos+"/"+goarch)
}

// ---------- macOS ----------

func pacoteMac(bin, saida, versao string) {
	exe, err := os.ReadFile(bin)
	must(err)
	plist := `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleName</key><string>Aurora RIG</string>
	<key>CFBundleDisplayName</key><string>Aurora RIG</string>
	<key>CFBundleIdentifier</key><string>io.github.lucasrmonteiro07.aurorarig</string>
	<key>CFBundleExecutable</key><string>AuroraRIG</string>
	<key>CFBundleIconFile</key><string>AuroraRIG</string>
	<key>CFBundlePackageType</key><string>APPL</string>
	<key>CFBundleShortVersionString</key><string>` + versao + `</string>
	<key>CFBundleVersion</key><string>` + versao + `</string>
	<key>LSMinimumSystemVersion</key><string>11.0</string>
	<key>LSUIElement</key><true/>
	<key>NSHumanReadableCopyright</key><string>Copyright (c) 2026 Aurora RIG. Licença MIT.</string>
</dict>
</plist>
`
	// LSUIElement: o lançador não tem janela própria; quem aparece no Dock é a janela do navegador.
	f, err := os.Create(saida)
	must(err)
	z := zip.NewWriter(f)
	add := func(nome string, dados []byte, modo os.FileMode) {
		h := &zip.FileHeader{Name: nome, Method: zip.Deflate, Modified: time.Now()}
		h.SetMode(modo) // o bit de execução precisa ir no zip, senão o macOS não abre o app
		w, err := z.CreateHeader(h)
		must(err)
		_, err = w.Write(dados)
		must(err)
	}
	add("AuroraRIG.app/Contents/Info.plist", []byte(plist), 0o644)
	add("AuroraRIG.app/Contents/PkgInfo", []byte("APPL????"), 0o644)
	add("AuroraRIG.app/Contents/MacOS/AuroraRIG", exe, 0o755)
	add("AuroraRIG.app/Contents/Resources/AuroraRIG.icns", icns(), 0o644)
	must(z.Close())
	must(f.Close())
	fmt.Println("  pacote", saida)
}

// icns monta o ícone do Mac com os PNGs de winres (o formato aceita PNG dentro).
func icns() []byte {
	var corpo bytes.Buffer
	for _, e := range []struct{ tipo, png string }{
		{"icp4", "icon-16.png"}, {"icp5", "icon-32.png"}, {"icp6", "icon-64.png"},
		{"ic07", "icon-128.png"}, {"ic08", "icon-256.png"},
	} {
		b, err := os.ReadFile(filepath.Join("winres", e.png))
		must(err)
		corpo.WriteString(e.tipo)
		must(binary.Write(&corpo, binary.BigEndian, uint32(8+len(b))))
		corpo.Write(b)
	}
	var out bytes.Buffer
	out.WriteString("icns")
	must(binary.Write(&out, binary.BigEndian, uint32(8+corpo.Len())))
	out.Write(corpo.Bytes())
	return out.Bytes()
}

// ---------- Linux ----------

const instalarSh = `#!/bin/sh
# Instala o Aurora RIG só para o seu usuário (sem sudo): binário, ícone e atalho no menu.
set -e
cd "$(dirname "$0")"
BIN="$HOME/.local/bin"
APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ICONES="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/256x256/apps"
mkdir -p "$BIN" "$APPS" "$ICONES"
install -m 755 aurora-rig "$BIN/aurora-rig"
install -m 644 aurora-rig.png "$ICONES/aurora-rig.png"
cat > "$APPS/aurora-rig.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Aurora RIG
Comment=Editor da pedaleira CUBE Baby
Exec=$BIN/aurora-rig
Icon=aurora-rig
Terminal=false
Categories=AudioVideo;Audio;Music;
StartupWMClass=AuroraRIG
EOF
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1 || true
echo "Pronto: procure por Aurora RIG no menu de aplicativos (ou rode $BIN/aurora-rig)."
`

const desinstalarSh = `#!/bin/sh
# Remove o Aurora RIG instalado pelo instalar.sh. Os seus timbres e backups ficam em ~/.config/AuroraRIG.
rm -f "$HOME/.local/bin/aurora-rig" \
  "${XDG_DATA_HOME:-$HOME/.local/share}/applications/aurora-rig.desktop" \
  "${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/256x256/apps/aurora-rig.png"
echo "Aurora RIG removido. Seus dados continuam em ~/.config/AuroraRIG."
`

const leiaMe = `Aurora RIG para Linux

1. Precisa do Google Chrome, Chromium, Microsoft Edge ou Brave instalado: o pedal conecta por
   Web MIDI com SysEx, e o app abre numa janela própria de um desses navegadores.
2. Rode ./instalar.sh para criar o atalho no menu, ou abra ./aurora-rig direto.
3. Ligue o pedal no USB e clique em Conectar. Na primeira vez o navegador pede para liberar
   o controle de dispositivos MIDI: aceite.

Os dados (timbres, pedaleira, backups) ficam em ~/.config/AuroraRIG.
Para usar outro navegador: AURORA_NAVEGADOR=/caminho/do/navegador aurora-rig
`

func pacoteLinux(bin, saida string) {
	exe, err := os.ReadFile(bin)
	must(err)
	png, err := os.ReadFile("winres/icon-256.png")
	must(err)
	f, err := os.Create(saida)
	must(err)
	gz := gzip.NewWriter(f)
	t := tar.NewWriter(gz)
	add := func(nome string, dados []byte, modo int64) {
		must(t.WriteHeader(&tar.Header{Name: "AuroraRIG/" + nome, Mode: modo, Size: int64(len(dados)), ModTime: time.Now(), Typeflag: tar.TypeReg}))
		_, err := io.Copy(t, bytes.NewReader(dados))
		must(err)
	}
	must(t.WriteHeader(&tar.Header{Name: "AuroraRIG/", Mode: 0o755, ModTime: time.Now(), Typeflag: tar.TypeDir}))
	add("aurora-rig", exe, 0o755)
	add("aurora-rig.png", png, 0o644)
	add("instalar.sh", []byte(instalarSh), 0o755)
	add("desinstalar.sh", []byte(desinstalarSh), 0o755)
	add("LEIA-ME.txt", []byte(leiaMe), 0o644)
	must(t.Close())
	must(gz.Close())
	must(f.Close())
	fmt.Println("  pacote", saida)
}

func must(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "erro:", err)
		os.Exit(1)
	}
}
