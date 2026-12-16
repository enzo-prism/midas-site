# Third-party notices

Provider SVGs in public/providers were obtained from the MIT-licensed enzo-prism/midas fork of steipete/CodexBar (`docs/logos` and `Sources/CodexBar/Resources`), which in turn bundles them from public catalogs such as SVGL. Marks included: Codex, Cursor, Meta, Claude, Gemini, GitHub Copilot, OpenRouter, Grok, Perplexity, Mistral, DeepSeek, Ollama, Kimi, MiniMax, Warp, Amp, Augment, Windsurf, OpenCode, and z.ai. The app previews use the native MidasLogo variants for Codex, Claude, Gemini, and Grok Bot. The logo strip renders most provider marks in monochrome. Provider names and marks remain trademarks of their owners. No endorsement is implied, and no logo has been redrawn. Technical-only edits: `augment.svg` gained the `viewBox` its 512x512 source omitted, and `opencode.svg` uses `currentColor` with `fill-opacity` so its two-tone geometry survives the monochrome filter. Amp, Windsurf, and z.ai use the icon-only variants bundled in the app's `Sources/CodexBar/Resources`.

NVIDIA’s light/dark SVG mark in `public/providers/nvidia-light.svg` and `nvidia-dark.svg` comes from the same SVGL assets bundled in Midas: https://svgl.app/library/nvidia-icon-light.svg and https://svgl.app/library/nvidia-icon-dark.svg. The original geometry and green are preserved; the only technical edit adds the standard SVG namespace required by browser image loading. See NVIDIA’s brand usage information at https://www.nvidia.com/en-us/about-nvidia/legal-info/logo-brand-usage. NVIDIA and DGX Spark are trademarks of NVIDIA Corporation. Use here identifies the local inference source and does not imply endorsement.

`public/og.png` is composed from the site's own crown mark, wordmark, typography, and illustrative demo values; the provider marks come from the same Midas resources as the interactive demo.

Lucide icons: ISC license, Lucide contributors. Geist fonts: SIL Open Font License, Vercel. Dependency distributions retain their license files.

The ASCII crown renderer is original work inspired by the rendering approach of Prism's website, not copied animation frames.

## CodexBar MIT notice
MIT License

Copyright (c) 2026 Peter Steinberger

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
