/**
 * Stepping Stone Academy - Share Service
 * Provides Android Native Web Share API + WhatsApp Intent + Clipboard fallback
 * Strictly avoids leaking any sensitive admin credentials or private student data
 */

export interface ShareOptions {
  title: string;
  text: string;
  url?: string;
  category?: 'public' | 'student' | 'parent' | 'admin' | 'admission' | 'receipt' | 'report_card' | 'notice';
}

export function getAppBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return 'https://steppingstone.academy';
}

export async function executeShare(options: ShareOptions): Promise<{ success: boolean; method: 'native' | 'clipboard' | 'whatsapp' }> {
  const shareUrl = options.url || getAppBaseUrl();
  const fullText = `${options.text}\n\n🔗 ${shareUrl}`;

  // 1. Try Android / iOS Native Web Share
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: options.title,
        text: options.text,
        url: shareUrl,
      });
      return { success: true, method: 'native' };
    } catch (e: unknown) {
      if ((e as Error)?.name === 'AbortError') {
        return { success: false, method: 'native' };
      }
      // Fall through to clipboard if share failed
    }
  }

  // 2. Fallback to Clipboard copy
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(fullText);
      return { success: true, method: 'clipboard' };
    }
  } catch (err) {
    console.warn('Clipboard write failed:', err);
  }

  // 3. Fallback textarea copy
  try {
    const el = document.createElement('textarea');
    el.value = fullText;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return { success: true, method: 'clipboard' };
  } catch (err) {
    return { success: false, method: 'clipboard' };
  }
}

export function openWhatsAppShare(text: string, url?: string): void {
  const targetUrl = url || getAppBaseUrl();
  const message = encodeURIComponent(`${text}\n\n👉 Access Portal: ${targetUrl}`);
  const waUrl = `https://api.whatsapp.com/send?text=${message}`;
  const anchor = document.createElement('a');
  anchor.href = waUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export const SHARE_TEMPLATES = {
  public: {
    title: 'STEPPING STONE ACADEMY - Admissions Open',
    text: `🏫 *STEPPING STONE ACADEMY*\n📍 Location: Hemra Chauk, Begusarai, Bihar\nFounder / Manager: Aryan Raj (Sonu)\n\n🎓 *Admissions Open for Session 2026-2027*\nClasses: Play Group to Class 8\nModern curriculum, English medium excellence, caring environment, and computer lab.`,
  },
  parents: {
    title: 'SSA Begusarai - Parent Portal',
    text: `👨‍👩‍👦 *STEPPING STONE ACADEMY - Parent Portal*\n\nParents can view student daily attendance, academic report cards, fee receipts, and school notices anytime on mobile.\n\nInstall the Android app or open directly in your browser:`,
  },
  students: {
    title: 'SSA Begusarai - Student Portal',
    text: `🎒 *STEPPING STONE ACADEMY - Student Academic Portal*\n\nCheck examination dates, syllabus, circulars, and report cards online:`,
  },
  admissions: {
    title: 'Online Admission Form - Stepping Stone Academy',
    text: `📝 *New Student Admission Form (Play Group to Class 8)*\n\nApply for new student admission at STEPPING STONE ACADEMY, Begusarai. Fill student details, upload documents, and submit online:`,
  },
  adminLink: {
    title: 'Stepping Stone Academy - Authorized Admin Portal',
    text: `🔐 *Admin Login Access - Stepping Stone Academy*\n\nNote: Access is strictly restricted to the 3 authorized admin accounts (Founder, Principal Sir, Authorized Teacher). Public accounts cannot access this panel.`,
  },
};
