// Leddokter-inator: dunne C-laag om de Spout2 DirectX 11 sender, aangeroepen vanuit Electron (koffi).
#include "SpoutDX.h"
#include <string>

static spoutDX *g = nullptr;
static std::string gName;

extern "C" __declspec(dllexport) int ldi_spout_open(const char *name) {
  if (!g) {
    g = new spoutDX();
    if (!g->OpenDirectX11()) { delete g; g = nullptr; return 0; }
  }
  if (gName != name) {
    g->ReleaseSender();
    g->SetSenderName(name);
    gName = name;
  }
  return 1;
}

// BGRA-pixels (zoals Electron ze levert) naar de gedeelde texture
extern "C" __declspec(dllexport) int ldi_spout_send(const unsigned char *px, unsigned int w, unsigned int h, unsigned int pitch) {
  if (!g || !px) return 0;
  return g->SendImage(px, w, h, pitch) ? 1 : 0;
}

extern "C" __declspec(dllexport) void ldi_spout_close() {
  if (!g) return;
  g->ReleaseSender();
  g->CloseDirectX11();
  delete g; g = nullptr; gName.clear();
}
