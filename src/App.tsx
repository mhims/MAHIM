/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { SiteProvider } from './context/SiteContext';
import { SalamiPage } from './components/SalamiPage';
import { WalletPage } from './components/WalletPage';
import { ChithiPage } from './components/ChithiPage';
import { KhujbePage } from './components/KhujbePage';
import { KolomKolomPage } from './components/KolomKolomPage';
import { DriveGatewayPage } from './components/DriveGatewayPage';
import { ClassroomPage } from './components/ClassroomPage';
import { ClassroomCoursesPage } from './components/ClassroomCoursesPage';
import { ClassroomInstructorPage } from './components/ClassroomInstructorPage';
import { ClassroomBlogListPage } from './components/ClassroomBlogListPage';
import { ClassroomBlogDetailPage } from './components/ClassroomBlogDetailPage';
import { TeacherProfilePage } from './components/TeacherProfilePage';
import { ClassroomMentorshipHubPage } from './components/ClassroomMentorshipHubPage';
import { ClassroomMentorshipDetailPage } from './components/ClassroomMentorshipDetailPage';
import { ExternalCourseDetailPage } from './components/ExternalCourseDetailPage';
import { PortfolioPage } from './components/PortfolioPage';
import { ThoughtsPage } from './components/ThoughtsPage';
import { MahimsWorldHome } from './components/MahimsWorldHome';
import { ClassroomMobileDock } from './components/ClassroomMobileDock';
import { GlobalAdminPanel } from './components/GlobalAdminPanel';
import { PoliticalSciencePage } from './components/PoliticalSciencePage';
import { SECTION_ROUTES, isValidRoute } from './utils/navigation';
import { trackPageView, getActiveWebhookUrl } from './utils/visitorTracker';

const SOCIAL_REDIRECT_URLS: Record<string, { url: string; label: string; color: string }> = {
  '/fb': { url: 'https://www.facebook.com/mahim2005', label: 'Facebook', color: '#1877F2' },
  '/ig': { url: 'https://www.instagram.com/_mahim_official_/', label: 'Instagram', color: '#E1306C' },
  '/wp': { url: 'https://wa.me/@mahim.wp', label: 'WhatsApp', color: '#25D366' },
};

export default function App() {
  const [currentPath, setCurrentPath] = useState(() => {
    if (typeof window === 'undefined') return '/';
    // Check if GitHub Pages 404 stored intended SPA redirect path
    try {
      let spaRedirect = sessionStorage.getItem('spa_redirect');
      if (!spaRedirect && window.location.search) {
        const params = new URLSearchParams(window.location.search);
        const qParam = params.get('spa_redirect');
        if (qParam) {
          spaRedirect = decodeURIComponent(qParam);
        }
      }
      if (spaRedirect) {
        try {
          sessionStorage.removeItem('spa_redirect');
        } catch {
          // ignore
        }
        const cleanRedirect = spaRedirect.replace(/\/+$/, '') || '/';
        if (window.history.replaceState) {
          window.history.replaceState(null, '', cleanRedirect);
        }
        if (isValidRoute(cleanRedirect)) {
          return cleanRedirect;
        }
      }
    } catch {
      // ignore
    }

    // Support both: If user enters with hash (e.g. #about or #salami or #wallet or /ps#routine), immediately resolve and clean URL
    let path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (window.location.hash) {
      if (path.startsWith('/ps') || path.startsWith('/dcups') || path.startsWith('/political-science')) {
        const sub = window.location.hash.replace(/^#[/]?/, '');
        path = sub ? `/ps/${sub}` : '/ps';
      } else {
        path = ('/' + window.location.hash.replace(/^#[/]?/, '')).replace(/\/+$/, '') || '/';
      }
    }

    // Auto-redirect 404 / unknown routes to homepage for clean SEO & user experience
    if (!isValidRoute(path)) {
      if (window.history.replaceState) {
        window.history.replaceState(null, '', '/');
      }
      return '/';
    }

    if (window.location.hash && window.history.replaceState) {
      window.history.replaceState(null, '', path);
    }
    return path;
  });

  const isSalami = currentPath === '/salami';
  const isWallet = currentPath === '/wallet';
  const isChithi = currentPath === '/chithi';
  const isKhujbe = currentPath === '/khujbe' || currentPath.startsWith('/khujbe/');
  const isKolomKolom = currentPath === '/kolom-kolom' || currentPath.startsWith('/kolom-kolom/');
  const isPoliticalScience =
    currentPath === '/ps' ||
    currentPath.startsWith('/ps/') ||
    currentPath === '/dcups' ||
    currentPath.startsWith('/dcups/') ||
    currentPath === '/political-science' ||
    currentPath.startsWith('/political-science/') ||
    currentPath === '/dcu-ps' ||
    currentPath.startsWith('/dcu-ps/');
  const isAdminPanel = currentPath === '/adminpanel' || currentPath.startsWith('/adminpanel/');
  const isThoughts =
    currentPath === '/thoughts' ||
    currentPath.startsWith('/thoughts/') ||
    currentPath === '/think-with-mahim' ||
    currentPath.startsWith('/think-with-mahim/') ||
    currentPath === '/thik-with-mahim' ||
    currentPath.startsWith('/thik-with-mahim/');
  const isAllF = currentPath === '/allf';
  const isAllU = currentPath === '/allu';
  const isAllL = currentPath === '/alll';
  const isClassroom = currentPath === '/classroom';
  const isClassroomBlogList = currentPath === '/classroom/blog';
  const isClassroomBlogDetail =
    currentPath.startsWith('/classroom/blog/') &&
    currentPath !== '/classroom/blog';
  const classroomBlogSlug = isClassroomBlogDetail ? currentPath.replace('/classroom/blog/', '') : '';
  const isClassroomInstructor = currentPath === '/classroom/instructor' || currentPath === '/classroom/instructors';
  const isClassroomCourses = currentPath === '/classroom/courses';
  const isMentorshipHub =
    currentPath === '/classroom/courses/mentorship' ||
    currentPath === '/classroom/mentorship' ||
    currentPath === '/courses/mentorship';
  const isMentorshipCourse =
    (currentPath.startsWith('/classroom/courses/mentorship/') &&
      currentPath !== '/classroom/courses/mentorship') ||
    (currentPath.startsWith('/courses/mentorship/') &&
      currentPath !== '/courses/mentorship');
  const mentorSlug = isMentorshipCourse
    ? currentPath
        .replace('/classroom/courses/mentorship/', '')
        .replace('/courses/mentorship/', '')
        .replace(/\/+$/, '')
    : '';
  const isOctalCourse = currentPath === '/classroom/courses/octal-1-hsc-ict';
  const isBanglaBossCourse = currentPath === '/classroom/courses/bangla-boss-2-course';
  const isExternalCourse = isOctalCourse || isBanglaBossCourse;
  const isTeacherProfile =
    currentPath.startsWith('/classroom/') &&
    !isClassroomInstructor &&
    !isClassroomCourses &&
    !isClassroomBlogList &&
    !isClassroomBlogDetail &&
    !isMentorshipHub &&
    !isMentorshipCourse &&
    !isExternalCourse;
  const teacherSlug = isTeacherProfile ? currentPath.replace('/classroom/', '') : '';
  const isPortfolio =
    currentPath === '/portfolio' ||
    currentPath === '/about' ||
    currentPath === '/skills' ||
    currentPath === '/experience' ||
    currentPath === '/education' ||
    currentPath === '/blog' ||
    currentPath === '/contact';

  const socialRedirect = SOCIAL_REDIRECT_URLS[currentPath] || null;
  const [iframeBlocked, setIframeBlocked] = useState(false);

  // Immediate direct external redirect when /fb, /ig, or /wp hits SPA router
  useEffect(() => {
    if (!socialRedirect) return;
    if (window.top && window.top !== window.self) {
      try {
        window.top.location.replace(socialRedirect.url);
      } catch {
        setIframeBlocked(true);
      }
      return;
    }
    window.location.replace(socialRedirect.url);
  }, [socialRedirect]);

  // Live Visitor Analytics (Google Analytics GA4 + Webhook to Google Sheets)
  useEffect(() => {
    if (socialRedirect) return;
    // Track Single-Page Application (SPA) route navigation in Google Analytics (GA4)
    if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
      (window as any).gtag('config', 'G-9BTLKBP1GS', {
        page_path: currentPath,
        page_title: document.title,
        page_location: window.location.href,
      });
    }

    const webhookUrl = getActiveWebhookUrl();
    if (!webhookUrl) return;
    const cleanup = trackPageView(webhookUrl, currentPath);
    return cleanup;
  }, [currentPath]);

  useEffect(() => {
    const handleUrlChange = () => {
      let path = window.location.pathname.replace(/\/+$/, '') || '/';
      if (window.location.hash) {
        if (path.startsWith('/ps') || path.startsWith('/dcups') || path.startsWith('/political-science')) {
          const sub = window.location.hash.replace(/^#[/]?/, '');
          path = sub ? `/ps/${sub}` : '/ps';
        } else {
          path = ('/' + window.location.hash.replace(/^#[/]?/, '')).replace(/\/+$/, '') || '/';
        }
      }

      if (!isValidRoute(path)) {
        if (window.history.replaceState) {
          window.history.replaceState(null, '', '/');
        }
        path = '/';
      } else if (window.location.hash && window.history.replaceState) {
        window.history.replaceState(null, '', path);
      }
      setCurrentPath(path);

      const sectionId = SECTION_ROUTES[path];
      if (sectionId) {
        if (sectionId === 'home') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }
      }
    };

    const handleCustomRoute = (e: Event) => {
      const customEvent = e as CustomEvent<{ path: string }>;
      if (customEvent.detail?.path) {
        setCurrentPath(customEvent.detail.path);
      }
    };

    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    window.addEventListener('app:routechange', handleCustomRoute);

    // Initial scroll to section if URL is /about, /skills, /experience, etc.
    const initialSection = SECTION_ROUTES[currentPath];
    if (initialSection && initialSection !== 'home') {
      const timer = setTimeout(() => {
        document.getElementById(initialSection)?.scrollIntoView({ behavior: 'smooth' });
      }, 350);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('popstate', handleUrlChange);
        window.removeEventListener('hashchange', handleUrlChange);
        window.removeEventListener('app:routechange', handleCustomRoute);
      };
    }

    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('hashchange', handleUrlChange);
      window.removeEventListener('app:routechange', handleCustomRoute);
    };
  }, [currentPath]);

  // Clean scroll spy to keep browser URL in sync without hashes
  useEffect(() => {
    if (socialRedirect || isSalami || isWallet || isChithi || isKhujbe || isKolomKolom || isPoliticalScience) return;

    let timeoutId: number;
    const sections = ['home', 'about', 'skills', 'experience', 'education', 'blog', 'contact'];

    const handleScroll = () => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        const scrollPos = window.scrollY + 250;
        for (let i = sections.length - 1; i >= 0; i--) {
          const sectionId = sections[i];
          const el = document.getElementById(sectionId);
          if (el && scrollPos >= el.offsetTop) {
            const targetPath = sectionId === 'home' ? '/' : `/${sectionId}`;
            if (
              window.location.pathname !== targetPath &&
              window.location.pathname !== '/salami' &&
              window.location.pathname !== '/wallet' &&
              window.location.pathname !== '/chithi' &&
              window.location.pathname !== '/khujbe' &&
              window.location.pathname !== '/kolom-kolom' &&
              window.location.pathname !== '/ps' &&
              window.location.pathname !== '/dcups' &&
              window.location.pathname !== '/political-science'
            ) {
              window.history.replaceState(null, '', targetPath);
            }
            break;
          }
        }
      }, 150);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.clearTimeout(timeoutId);
    };
  }, [
    socialRedirect,
    isSalami,
    isWallet,
    isChithi,
    isKhujbe,
    isKolomKolom,
    isPoliticalScience,
    isAllF,
    isAllU,
    isAllL,
    isClassroom,
    isClassroomCourses,
    isClassroomInstructor,
    isMentorshipHub,
    isMentorshipCourse,
    isOctalCourse,
    isBanglaBossCourse,
    isTeacherProfile,
  ]);

  if (socialRedirect) {
    return (
      <div className="min-h-screen bg-[#090d16] text-zinc-100 flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="max-w-sm w-full rounded-2xl bg-[#111827] border border-zinc-800 p-7">
          <p className="text-lg font-bold text-white mb-2">
            {socialRedirect.label} এ নিয়ে যাওয়া হচ্ছে...
          </p>
          <p className="text-xs text-zinc-400 mb-5 leading-relaxed">
            {iframeBlocked
              ? `প্রিভিউ ফ্রেমে সরাসরি রিডাইরেক্ট ব্লক থাকে — নতুন ট্যাবে ${socialRedirect.label} ওপেন করতে নিচের বাটনে ক্লিক করুন`
              : 'অটোমেটিক ওপেন না হলে নিচের বাটনে ক্লিক করুন'}
          </p>
          <a
            href={socialRedirect.url}
            target={iframeBlocked ? '_blank' : '_top'}
            rel="noopener noreferrer"
            style={{ backgroundColor: socialRedirect.color, color: socialRedirect.label === 'WhatsApp' ? '#052e16' : '#ffffff' }}
            className="inline-block px-5 py-2.5 rounded-xl text-xs font-extrabold"
          >
            Open {socialRedirect.label}
          </a>
        </div>
      </div>
    );
  }

  if (isAdminPanel) {
    return (
      <SiteProvider>
        <GlobalAdminPanel />
      </SiteProvider>
    );
  }

  if (isPoliticalScience) {
    return <PoliticalSciencePage />;
  }

  if (isSalami) {
    return <SalamiPage />;
  }

  if (isWallet) {
    return <WalletPage />;
  }

  if (isChithi) {
    return <ChithiPage />;
  }

  if (isKhujbe) {
    return <KhujbePage />;
  }

  if (isKolomKolom) {
    return <KolomKolomPage />;
  }

  if (isAllF) {
    return <DriveGatewayPage mode="allf" />;
  }

  if (isAllU) {
    return <DriveGatewayPage mode="allu" />;
  }

  if (isAllL) {
    return <DriveGatewayPage mode="alll" />;
  }

  if (isOctalCourse) {
    return (
      <>
        <ExternalCourseDetailPage courseId="octal-1-hsc-ict" />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isBanglaBossCourse) {
    return (
      <>
        <ExternalCourseDetailPage courseId="bangla-boss-2-course" />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isMentorshipCourse) {
    return (
      <>
        <ClassroomMentorshipDetailPage slug={mentorSlug} />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isMentorshipHub) {
    return (
      <>
        <ClassroomMentorshipHubPage />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isClassroomCourses) {
    return (
      <>
        <ClassroomCoursesPage />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isClassroomInstructor) {
    return (
      <>
        <ClassroomInstructorPage />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isClassroomBlogDetail) {
    return (
      <>
        <ClassroomBlogDetailPage slug={classroomBlogSlug} />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isClassroomBlogList) {
    return (
      <>
        <ClassroomBlogListPage />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isTeacherProfile) {
    return (
      <>
        <TeacherProfilePage slug={teacherSlug} />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isClassroom || currentPath.startsWith('/classroom')) {
    return (
      <>
        <ClassroomPage />
        <ClassroomMobileDock currentPath={currentPath} />
      </>
    );
  }

  if (isThoughts) {
    return (
      <SiteProvider>
        <ThoughtsPage />
      </SiteProvider>
    );
  }

  if (isPortfolio) {
    const initialSection = currentPath !== '/portfolio' ? SECTION_ROUTES[currentPath] : undefined;
    return (
      <SiteProvider>
        <PortfolioPage initialSection={initialSection} />
      </SiteProvider>
    );
  }

  return (
    <SiteProvider>
      <MahimsWorldHome />
    </SiteProvider>
  );
}
