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
      console.error("Invalid JSON:", body);
      res.writeHead(400);
      res.end("Invalid JSON");
      return;
    }

    console.log("Received payload:", JSON.stringify(payload));

    // Listmonk sends recipients as an array
    const recipients = payload.recipients || [];
    if (recipients.length === 0) {
      console.error("No recipients found");
      res.writeHead(400);
      res.end("No recipients");
      return;
    }

    const toList = recipients.map(r => ({
      email: r.email,
      name: r.name || ""
    }));

    const brevoPayload = JSON.stringify({
      sender: {
        name: "Promo Vision",
        email: "sales@promo-vision.pl",
      },
      to: toList,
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
        console.log(`Sent to ${toList.map(r=>r.email).join(",")} — status: ${apiRes.statusCode} — ${data}`);
        // Listmonk expects 200, Brevo returns 201 — normalize to 200
        const statusCode = apiRes.statusCode === 201 ? 200 : apiRes.statusCode;
        res.writeHead(statusCode);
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
