import { readArchive } from "./huawei";
self.onmessage = async (event: MessageEvent<File>) => {
  try {
    const file = event.data;
    self.postMessage({ report: readArchive(new Uint8Array(await file.arrayBuffer()), file.name) });
  } catch {
    self.postMessage({
      error:
        "Dosya okunamadı. ZIP şifreliyse önce açıp içindeki JSON veya CSV dosyasını seç. Açılmış dosya sınırı 64 MB.",
    });
  }
};
