# FitApp — Yol Haritası

## Tamamlanan — Temel altyapı
- Next.js + Tailwind + Framer Motion
- Soft Lunar Glass tema ve mobil uyumlu arayüz
- Supabase Auth, profil oluşturma ve kullanıcı bazlı RLS
- Mifflin-St Jeor BMR/TDEE ve kalori hedefi düzenleme
- Cut / Maintain / Bulk sınıflandırması

## Tamamlanan — Besin arama ve kayıt
- Open Food Facts paketli ürün araması
- Barkod ile ürün getirme
- USDA FoodData Central genel gıda araması
- Kahvaltı / öğle / akşam / atıştırmalık kaydı
- Porsiyon gramına göre kalori, makro ve mikro besin ölçekleme
- Manuel besin girişi

## Tamamlanan — Günlük takip
- Günlük kalori ve makro toplamları
- 14 vitamin/mineral için günlük toplamlar ve referans yüzdeleri
- Supabase RLS korumalı kalıcı su kaydı (250 ml porsiyon)
- Kullanıcının son su kaydını geri alabilmesi

## Tamamlanan — Haftalık analiz
- Son 7 gün kalori grafiği ve kalori hedef çizgisi
- Protein tüketim grafiği
- Su tüketim grafiği
- Günlük ortalama kalori/protein ve haftalık su özeti
- Mikro besinlerin veri kaynağı ve porsiyon kapsamı hakkında açıklama
- API kullanmayan protein/mikro besin ve mevsim önerileri
- Favori besinler ve makro hedefleri
- Vitest ile hesaplama ve mikro besin birim testleri

## Sonraki isteğe bağlı geliştirmeler
- Öğün geçmişini düzenleme/silme
- Kilo takibi ve trend grafiği
- PWA ve çevrimdışı kayıt kuyruğu
- Veri kalitesi kontrollerini genişletme
- Ana sayfa ve besin ekleme ekranını küçük bileşen/hook'lara ayırma

## Notlar
- USDA API key isteğe bağlıdır. Anahtar tanımlanmazsa sınırlı DEMO_KEY kullanılır.
- Open Food Facts verileri topluluk katkılıdır; ürün etiketleriyle kontrol edilmelidir.
- Mikro besin hedefleri yaş/cinsiyet bazlı genel referanslardır, tıbbi tavsiye değildir.
