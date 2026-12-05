function escapeHtmlBasic(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineMarkdown(escapedLine: string): string {
  // Links: [Label](https://... or /path)
  let out = escapedLine.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g,
    '<a href="$2" class="text-[#9A7D3A] underline font-semibold hover:text-[#0A1628]" target="_blank" rel="noopener noreferrer">$1</a>'
  );
  // Bold: **text**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-bold text-[#0A1628]">$1</strong>');
  // Italic: *text*
  out = out.replace(/\*([^*]+)\*/g, '<em class="italic">$1</em>');
  return out;
}

/**
 * Converts article Markdown (## headings, ### subheadings, bullet lists, **bold**, *italic*, [links](url))
 * into sanitized HTML for both live public articles and Marketing Studio previews.
 */
export function markdownToSafeHtml(md: string): string {
  const escaped = escapeHtmlBasic(String(md || '').replace(/\r\n/g, '\n'));
  const lines = escaped.split('\n');
  const htmlParts: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      htmlParts.push('</ul>');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }

    if (line.startsWith('### ')) {
      closeList();
      htmlParts.push(
        `<h3 class="text-lg font-serif font-bold text-[#0A1628] pt-3 pb-1">${formatInlineMarkdown(
          line.slice(4)
        )}</h3>`
      );
      continue;
    }

    if (line.startsWith('## ')) {
      closeList();
      htmlParts.push(
        `<h2 class="text-xl sm:text-2xl font-serif font-bold text-[#0A1628] pt-4 pb-1">${formatInlineMarkdown(
          line.slice(3)
        )}</h2>`
      );
      continue;
    }

    if (line.startsWith('# ')) {
      closeList();
      htmlParts.push(
        `<h2 class="text-2xl font-serif font-bold text-[#0A1628] pt-4 pb-1">${formatInlineMarkdown(
          line.slice(2)
        )}</h2>`
      );
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!inList) {
        htmlParts.push('<ul class="list-disc pl-6 space-y-1.5 text-base text-gray-700 my-2">');
        inList = true;
      }
      htmlParts.push(`<li>${formatInlineMarkdown(line.slice(2))}</li>`);
      continue;
    }

    closeList();
    htmlParts.push(
      `<p class="text-base text-gray-700 leading-relaxed">${formatInlineMarkdown(line)}</p>`
    );
  }

  closeList();
  return htmlParts.join('\n');
}

