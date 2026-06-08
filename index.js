const http = require("http");
const https = require("https");

const PORT = process.env.PORT || 3000;
const BREVO_API_KEY = process.env.BREVO_API_KEY;

const server = http.createServer((req, res) => {
  if (req.method !== "POST") {
    res.writeHead(200);
    res.end("Listmonk-Brevo bridge running");
    return;
  }

  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    let payload;
    try {
      payload = JSON.parse(body);
    } catch (e) {
      res.writeHead(400);
      res.end("Invalid JSON");
      return;
    }

    const brevoPayload = JSON.stringify({
      sender: {
        name: payload.from_name || "Promo Vision",
        email: payload.from_email || "sales@promo-vision.pl",
      },
      to: [{ email: payload.to, name: payload.to_name || "" }],
      subject: payload.subject,
      htmlContent: payload.body,
    });

    const options = {
      hostname: "api.brevo.com",
      path: "/v3/smtp/email",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY,
        "Content-Length": Buffer.byteLength(brevoPayload),
      },
    };

    const apiReq = https.request(options, (apiRes) => {
      let data = "";
      apiRes.on("data", (chunk) => (data += chunk));
      apiRes.on("end", () => {
        console.log(`Sent to ${payload.to} — status: ${apiRes.statusCode}`);
        res.writeHead(apiRes.statusCode);
        res.end(data);
      });
    });

    apiReq.on("error", (e) => {
      console.error("Brevo API error:", e);
      res.writeHead(500);
      res.end("Error contacting Brevo API");
    });

    apiReq.write(brevoPayload);
    apiReq.end();
  });
});

server.listen(PORT, () => {
  console.log(`Bridge running on port ${PORT}`);
});
