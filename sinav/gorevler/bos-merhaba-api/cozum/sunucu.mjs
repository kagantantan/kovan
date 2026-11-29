// Merhaba dünya servisi: bağımlılıksız, tek dosya.
import http from "node:http";

const port = Number(process.env.PORT ?? 3000);

const sunucu = http.createServer((istek, yanit) => {
  const adres = new URL(istek.url ?? "/", "http://127.0.0.1");
  const gonder = (kod, govde) => {
    yanit.writeHead(kod, { "content-type": "application/json; charset=utf-8" });
    yanit.end(JSON.stringify(govde));
  };
  if (istek.method === "GET" && adres.pathname === "/merhaba") return gonder(200, { mesaj: `Merhaba ${adres.searchParams.get("ad") || "dünya"}` });
  gonder(404, { hata: "bulunamadı" });
});

sunucu.listen(port, "127.0.0.1");
