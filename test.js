import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

console.log("Testing API...");

const client = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

async function run() {
  const response = await client.models.generateContent({
    model: "models/gemini-2.5-flash",
    contents: "Say hello in one sentence"
  });

  console.log("✅ Response:", response.text);
}

run();
