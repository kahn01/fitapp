# Soft Lunar Glass — Tema Sistemi

## Renk Paleti

| Rol | İsim | Hex / Değer |
|-----|------|-------------|
| Ana Arka Plan | Deep Night | `#0B0F1A` |
| İkincil Arka Plan | Soft Navy | `#111827` |
| Cam (Glass) | Translucent | `rgba(255, 255, 255, 0.06)` |
| Cam Kenar | Soft Border | `rgba(255, 255, 255, 0.08)` |
| Primary | Soft Cyan | `#67E8F9` |
| Secondary | Soft Violet | `#A78BFA` |
| Maintain / Başarı | Soft Mint | `#6EE7B7` |
| Cut | Soft Coral | `#FB7185` |
| Bulk | Soft Amber | `#FCD34D` |
| Ana Metin | Soft White | `#F1F5F9` |
| İkincil Metin | Muted | `#94A3B8` |

## Görsel Dil

- Glassmorphism: `backdrop-blur-xl` + düşük opacity
- Soft glow (cyan ve violet çok hafif)
- Geniş radius (16–24px)
- Yavaş ve akıcı animasyonlar (300–500ms, ease-out)
- Sert gölge yok, sadece soft ambient light

## CSS Değişkenleri (Öneri)

```css
:root {
  --bg-primary: #0B0F1A;
  --bg-secondary: #111827;
  --glass: rgba(255, 255, 255, 0.06);
  --glass-border: rgba(255, 255, 255, 0.08);
  --primary: #67E8F9;
  --secondary: #A78BFA;
  --success: #6EE7B7;
  --cut: #FB7185;
  --bulk: #FCD34D;
  --text-primary: #F1F5F9;
  --text-secondary: #94A3B8;
}
```
