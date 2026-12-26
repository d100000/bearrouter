/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
export const EXAMPLE_LANGUAGES = [
  { id: 'python', label: 'Python' },
  { id: 'node', label: 'Node.js' },
  { id: 'curl', label: 'cURL' },
] as const

export type ExampleLanguage = (typeof EXAMPLE_LANGUAGES)[number]['id']

/** A first request to copy: the key is read from the environment. */
export function getExampleRequest(
  language: ExampleLanguage,
  baseUrl: string,
  model: string
): string {
  if (language === 'python') {
    return `import os
from openai import OpenAI

client = OpenAI(
    base_url="${baseUrl}/v1",
    api_key=os.environ["API_KEY"],
)

response = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello"}],
)
print(response.choices[0].message.content)`
  }

  if (language === 'node') {
    return `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${baseUrl}/v1",
  apiKey: process.env.API_KEY,
});

const response = await client.chat.completions.create({
  model: "${model}",
  messages: [{ role: "user", content: "Hello" }],
});
console.log(response.choices[0].message.content);`
  }

  return `curl ${baseUrl}/v1/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello"}]
  }'`
}

export type CodePart = { text: string; kind: 'plain' | 'string' | 'keyword' }

const MARKED = /("[^"\n]*")|\b(?:import|from|const|new|await|print|curl)\b/g

/** Splits a request into the parts that are coloured differently. */
export function splitCode(code: string): CodePart[] {
  const parts: CodePart[] = []
  let end = 0
  for (const match of code.matchAll(MARKED)) {
    if (match.index > end) {
      parts.push({ text: code.slice(end, match.index), kind: 'plain' })
    }
    parts.push({ text: match[0], kind: match[1] ? 'string' : 'keyword' })
    end = match.index + match[0].length
  }
  if (end < code.length) parts.push({ text: code.slice(end), kind: 'plain' })
  return parts
}
