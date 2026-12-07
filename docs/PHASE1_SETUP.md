# Faz 1 — Kurulum ve güvenlik

## Gerekli ortam değişkenleri

`.env.local` ve Vercel Production/Preview ortamlarına:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (veya Supabase publishable key)

Service role anahtarı tarayıcıya gönderilmemelidir.

## Profil güvenliği

`supabase/migrations/20261207000100_profiles_rls.sql` mevcut `profiles` tablosunda RLS'yi açar ve her kullanıcının yalnızca kendi profilini görmesine/değiştirmesine izin verir. Migration, tablo sütunlarını değiştirmez.

## Auth

Supabase Authentication > URL Configuration alanında Site URL olarak `https://fitapp-kahn01s-projects.vercel.app` tanımlanmalı. Redirect URL allow listesine `https://fitapp-kahn01s-projects.vercel.app/auth/callback` eklenmeli. E-posta doğrulaması açık ise kayıt sonrası kullanıcı gelen doğrulama bağlantısına tıklamalıdır. E-posta şablonunda `{{ .ConfirmationURL }}` kullanılmalıdır.

## Profil hesaplama

BMR, Mifflin-St Jeor formülüyle; TDEE ise seçilen aktivite katsayısıyla hesaplanır. Cut varsayılanı TDEE'nin %85'i, maintain TDEE, bulk TDEE'nin %110'udur. Kullanıcı hedef kaloriyi ayrıca değiştirebilir. Bu değerler tahmindir, tıbbi öneri değildir.