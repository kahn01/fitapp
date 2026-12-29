"use client";
import { useContext, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check, Download, Share, Smartphone } from "lucide-react";
import { InstallContext } from "@/components/InstallProvider";
export default function Install() {
  const { installed, install } = useContext(InstallContext);
  const [failed, setFailed] = useState(false);
  return (
    <main className="sport-page small-page">
      <section className="sport-card instructions">
        <Image src="/icons/app-192.png" height={76} width={76} alt="FitApp" />
        <h1 className="my-4">FitApp cebinde</h1>
        <p className="muted">
          FitApp’i ana ekranından tek dokunuşla aç. Antrenman kayıtlarını eşitlemek ve Dot ile konuşmak için
          internet bağlantısı gerekir.
        </p>
        {installed ? (
          <p role="status">
            <Check size={16} /> FitApp ana ekran uygulaması olarak hazır.
          </p>
        ) : (
          <>
            {install && (
              <button className="lime wide" onClick={() => install().catch(() => setFailed(true))}>
                <Download size={18} />
                FitApp’i yükle
              </button>
            )}
            {failed && <p role="alert">Otomatik kurulum açılamadı. Aşağıdaki adımları kullan.</p>}
            <h2 className="mt-7 mb-2">
              <Smartphone />
              Android · Chrome
            </h2>
            <ol>
              <li>FitApp’i Chrome’da aç. Sağ üstteki üç noktaya dokun.</li>
              <li>
                <b>Ana ekrana ekle</b> ve ardından <b>Yükle</b> veya <b>Kısayol oluştur</b> seçeneğine dokun.
              </li>
            </ol>
            <h2 className="mt-6 mb-2">
              <Share />
              iPhone · Safari
            </h2>
            <ol>
              <li>
                FitApp’i Safari’de aç. <b>Paylaş</b> düğmesine dokun.
              </li>
              <li>
                <b>Ana Ekrana Ekle</b> seçeneğine dokun. Varsa <b>Web Uygulaması Olarak Aç</b> seçeneğini
                etkinleştir. <b>Ekle</b> ile bitir.
              </li>
            </ol>
            <small>
              Mesaj uygulamasının içindeki tarayıcıda kurulum görünmeyebilir. Bağlantıyı doğrudan Safari veya
              Chrome ile aç.
            </small>
          </>
        )}
        <Link className="soft wide" href="/">
          FitApp’e dön
        </Link>
      </section>
    </main>
  );
}
