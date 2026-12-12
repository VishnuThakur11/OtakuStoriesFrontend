const ALLOWED_ELEMENTS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'blockquote',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'hr',
  'figure',
  'figcaption',
  'img',
];

const ALLOWED_ATTRIBUTES = ['src', 'alt', 'title', 'width', 'height', 'class'];

let domPurifyPromise: Promise<(typeof import('dompurify'))['default']> | null = null;

function loadDOMPurify() {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod);
  return domPurifyPromise;
}

/**
 * Safely sanitizes and inserts chapter HTML into a DOM element, preferring the native
 * Sanitizer API (`setHTML`) when available and falling back to DOMPurify.
 */
export async function safeSetChapterHtml(el: HTMLElement, html: string): Promise<void> {
  if ('setHTML' in Element.prototype) {
    (
      el as HTMLElement & {
        setHTML: (
          input: string,
          opts?: { sanitizer?: { elements: string[]; attributes: string[] } }
        ) => void;
      }
    ).setHTML(html, {
      sanitizer: {
        elements: ALLOWED_ELEMENTS,
        attributes: ALLOWED_ATTRIBUTES,
      },
    });
    return;
  }

  const DOMPurify = await loadDOMPurify();
  el.innerHTML = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_ELEMENTS, '#text'],
    ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false,
  });
}

/**
 * Splits sanitized chapter HTML into balanced reader pages by block nodes & approximate words.
 */
export function paginateChapterHtml(html: string, wordsPerPage = 260): string[] {
  if (typeof window === 'undefined') return [html];

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const blocks = Array.from(doc.body.children);

  if (blocks.length === 0) {
    const trimmed = html.trim();
    return trimmed ? [trimmed] : ['<p><em>This chapter has no content yet.</em></p>'];
  }

  const pages: string[] = [];
  let currentNodes: string[] = [];
  let currentWords = 0;

  for (const block of blocks) {
    const hasImage = block.tagName === 'FIGURE' || block.querySelector('img') !== null;
    const text = block.textContent?.trim() ?? '';
    const blockWords = text ? text.split(/\s+/).length : 0;
    const effectiveWeight = hasImage ? Math.max(blockWords, Math.floor(wordsPerPage * 0.55)) : blockWords;

    if (currentNodes.length > 0 && currentWords + effectiveWeight > wordsPerPage) {
      pages.push(currentNodes.join(''));
      currentNodes = [];
      currentWords = 0;
    }

    currentNodes.push(block.outerHTML);
    currentWords += effectiveWeight;
  }

  if (currentNodes.length > 0) {
    pages.push(currentNodes.join(''));
  }

  return pages.length > 0 ? pages : ['<p></p>'];
}
