import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

type ChatMessage = { role: "user" | "assistant"; content: string };
export async function POST(request: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) return NextResponse.json({ error: "Kimlik doğrulama yapılandırılmamış." }, { status: 503 });
    const cookieStore = await cookies();
    const supabase = createServerClient(url, anonKey, { cookies: { getAll: () => cookieStore.getAll(), setAll: values => { try { values.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); } catch {} } } });
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "AI koçunu kullanmak için giriş yapmalısın." }, { status: 401 });
    const key = process.env.OPENAI_API_KEY;
    if (!key) return NextResponse.json({ error: "AI koçu için sunucu tarafında OPENAI_API_KEY tanımlanmalı." }, { status: 503 });
    const body = await request.json() as { messages?: ChatMessage[]; image?: string };
    const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    if (!messages.length || messages.some(m => !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || m.content.length > 4000)) {
      return NextResponse.json({ error: "Mesaj formatı geçersiz." }, { status: 400 });
    }
    const latest = messages.at(-1);
    if (!latest || latest.role !== "user") return NextResponse.json({ error: "Son mesaj kullanıcı mesajı olmalı." }, { status: 400 });
    const content: Array<Record<string, unknown>> = [{ type: "text", text: latest.content }];
    if (body.image) {
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(body.image) || body.image.length > 5_500_000) return NextResponse.json({ error: "Görsel PNG, JPEG veya WebP olmalı ve 4 MB sınırını aşmamalı." }, { status: 400 });
      content.push({ type: "image_url", image_url: { url: body.image, detail: "low" } });
    }
    const input: Array<{ role: string; content: string | Array<Record<string, unknown>> }> = messages.slice(0, -1).map(m => ({ role: m.role, content: m.content }));
    input.push({ role: "user", content });
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        temperature: 0.4,
        max_tokens: 700,
        messages: [
          { role: "system", content: "Sen FİTAPP içinde çalışan bir beslenme ve egzersiz yardımcı asistanısın. Türkçe, net ve ölçülü cevap ver. Kullanıcının verdiği bilgiler dışında kişisel sağlık verisi varsayma. Kalori ve porsiyon tahminlerinin yaklaşık olduğunu açıkça belirt. Hastalık teşhisi koyma, ilaç veya takviye dozu önerme, tehlikeli kilo verme tavsiyesi verme. Egzersiz tekniğinde ağrı veya sakatlanma varsa durmayı ve profesyonel değerlendirmeyi öner. Yeme bozukluğu, aşırı kısıtlama veya sağlık riski işaretlerinde güvenliği önceliklendir." },
          ...input
        ]
      })
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data.error?.message ?? "AI servisine ulaşılamadı." }, { status: 502 });
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== "string") return NextResponse.json({ error: "Asistan yanıt üretemedi." }, { status: 502 });
    return NextResponse.json({ answer });
  } catch {
    return NextResponse.json({ error: "İstek işlenemedi." }, { status: 400 });
  }
}
