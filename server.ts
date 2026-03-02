
import express from "express";
import { createServer as createViteServer } from "vite";
import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs";
import path from "path";
import os from "os";

const execPromise = promisify(exec);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API route to extract audio from TikTok/YouTube using yt-dlp
  app.post("/api/extract", async (req, res) => {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({ error: "URL is required" });
    }

    try {
      const tempDir = os.tmpdir();
      const outputTemplate = path.join(tempDir, `extract_${Date.now()}.%(ext)s`);
      
      // We use yt-dlp to extract the best audio and convert it to mp3
      // --extract-audio --audio-format mp3 --audio-quality 0
      // We use -o to specify output path
      // We use --no-playlist to avoid downloading multiple videos
      const command = `yt-dlp -x --audio-format mp3 --no-playlist -o "${outputTemplate}" "${url}"`;
      
      console.log(`Executing: ${command}`);
      const { stdout, stderr } = await execPromise(command);
      console.log("yt-dlp stdout:", stdout);

      // Find the created file. yt-dlp might change the extension to .mp3
      // We need to find the file that starts with our prefix
      const files = fs.readdirSync(tempDir);
      const createdFile = files.find(f => f.startsWith(path.basename(outputTemplate).split('.')[0]) && f.endsWith('.mp3'));

      if (!createdFile) {
        throw new Error("Failed to find extracted audio file.");
      }

      const filePath = path.join(tempDir, createdFile);
      const audioBuffer = fs.readFileSync(filePath);
      const base64Data = audioBuffer.toString('base64');

      // Cleanup
      fs.unlinkSync(filePath);

      res.json({ 
        base64Data, 
        mimeType: "audio/mp3",
        filename: createdFile
      });

    } catch (error: any) {
      console.error("Extraction error:", error);
      res.status(500).json({ error: error.message || "Failed to extract audio from link." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve("dist/index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
