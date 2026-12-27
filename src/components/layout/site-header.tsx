"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown01Icon,
  Bookmark01Icon,
  BookOpen01Icon,
  Calendar03Icon,
  Cancel01Icon,
  DashboardSquare01Icon,
  Login02Icon,
  UserCircleIcon,
  Home01Icon,
  InformationCircleIcon,
  LibraryIcon,
  Menu01Icon,
  Mosque01Icon,
  Moon01Icon,
  PauseIcon,
  PlayIcon,
  Quran01Icon,
  Search01Icon,
  Settings02Icon,
  SunIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../ui/icon";
import { ModeSwitch } from "../theme/mode-switch";
import { BrandLogo, SITE_NAME } from "./brand-logo";
import styles from "./site-header.module.scss";

const HOME = { href: "/", label: "الرئيسية", icon: Home01Icon };
const DASHBOARD = { href: "/dashboard", label: "لوحة التحكم", icon: DashboardSquare01Icon };
const ABOUT = { href: "/about", label: "عن الموقع", icon: InformationCircleIcon };

const GROUPS = [
  {
    id: "reading",
    label: "القراءة",
    icon: Quran01Icon,
    art: "/art/home/mushaf.webp",
    links: [
      { href: "/mushaf", label: "المصحف", icon: Quran01Icon, description: "تصفّح المصحف بترقيم المدينة" },
      { href: "/surahs", label: "السور", icon: BookOpen01Icon, description: "ابحث عن سورة واقرأ آياتها" },
      { href: "/daily", label: "آية اليوم", icon: Calendar03Icon, description: "آية مختارة مع تفسيرها وتلاوتها" },
      { href: "/hadith", label: "الأربعون النووية", icon: BookOpen01Icon, description: "اقرأ الأحاديث مع تخريجها" },
    ],
  },
  {
    id: "listening",
    label: "الاستماع",
    icon: Mosque01Icon,
    art: "/art/home/recitations.webp",
    links: [
      { href: "/prayers", label: "التلاوات", icon: Mosque01Icon, description: "تصفّح القرّاء واستمع إلى التلاوات" },
      { href: "/sleep", label: "وضع النوم", icon: Moon01Icon, description: "استماع ليلي مع مؤقّت للنوم" },
      { href: "/prayers/settings", label: "إعدادات المشغّل", icon: Settings02Icon, description: "اضبط تفضيلات الاستماع" },
    ],
  },
  {
    id: "routine",
    label: "الورد اليومي",
    icon: SunIcon,
    art: "/art/home/athkar.webp",
    links: [
      { href: "/ethkar", label: "الأذكار", icon: SunIcon, description: "أذكار الصباح والمساء وقبل النوم" },
      { href: "/bookmarks", label: "وضع اليوم", icon: Bookmark01Icon, description: "تابع القراءة من حيث توقّفت" },
      { href: "/saved", label: "المحفوظات", icon: LibraryIcon, description: "ارجع إلى الآيات والعلامات التي حفظتها" },
    ],
  },
];

const DHIKR = [
  "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
  "الْحَمْدُ لِلَّهِ",
  "لَا إِلَٰهَ إِلَّا اللَّهُ",
  "اللَّهُ أَكْبَرُ",
];

const NAV_LINKS = [HOME, ...GROUPS.flatMap((group) => group.links), DASHBOARD, ABOUT];

export function SiteHeader() {
  const path = usePathname();
  const currentHref = NAV_LINKS.find((link) => link.href === path)?.href ??
    NAV_LINKS.find((link) => link.href !== "/" && path.startsWith(`${link.href}/`))?.href;
  const [selection, setSelection] = useState<{ id: string; path: string } | null>(null);
  const activeGroup = selection?.path === path ? selection.id : null;
  const [account, setAccount] = useState<{authenticated:boolean;oauthReady:boolean}|null>(null);
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  useEffect(() => {
    if(path.startsWith("/activity") || path.startsWith("/dashboard"))return;
    const controller=new AbortController();
    fetch("/api/biyusr/auth/status",{cache:"no-store",signal:controller.signal})
      .then(r=>r.ok?r.json():null)
      .then(v=>{if(v)setAccount({authenticated:Boolean(v.authenticated),oauthReady:Boolean(v.oauthReady)});})
      .catch(()=>{});
    return()=>controller.abort();
  },[path]);
  const accountHref=account?.authenticated?"/dashboard":"/api/biyusr/auth/login";
  const accountLabel=account?.authenticated?"حسابي":"ابدأ بِيُسر";

  useEffect(() => {
    if (!activeGroup) return;

    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !navigation.current?.contains(event.target)) {
        setSelection(null);
      }
    };

    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [activeGroup]);

  const openMenu = () => {
    if (!drawer.current || drawer.current.open) return;
    setSelection(null);
    drawer.current.showModal();
    setOpen(true);
  };

  return (
    <header data-site-header className={styles.header}>
      <div className={styles.remembranceBar} data-paused={paused}>
        <div className={styles.remembranceWords} aria-hidden="true">
          {DHIKR.map((text, index) => (
            <span key={text} style={{ animationDelay: `${index * 5 - 0.6}s` }}>{text}</span>
          ))}
        </div>
        <button
          type="button"
          className={styles.remembranceToggle}
          aria-label="إيقاف حركة شريط الأذكار"
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
        >
          <Icon icon={paused ? PlayIcon : PauseIcon} size={13} />
        </button>
      </div>
      <div className={styles.inner}>
        <button
          type="button"
          className={styles.menuButton}
          ref={menuButton}
          aria-label="القائمة"
          aria-expanded={open}
          aria-controls="site-navigation-drawer"
          onClick={openMenu}
        >
          <Icon icon={Menu01Icon} size={18} />
        </button>

        <Link href="/" className={styles.brand} aria-label={`${SITE_NAME} — الرئيسية`}>
          <BrandLogo />
        </Link>

        <nav
          ref={navigation}
          className={styles.nav}
          aria-label="أقسام الموقع"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setSelection(null);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !activeGroup) return;
            event.preventDefault();
            event.currentTarget.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
            setSelection(null);
          }}
        >
          <Link href={HOME.href} className={styles.link} aria-current={currentHref === HOME.href ? "page" : undefined} onNavigate={() => setSelection(null)}>
            <Icon icon={HOME.icon} size={15} />
            {HOME.label}
          </Link>
          {GROUPS.map((group) => {
            const expanded = activeGroup === group.id;
            return (
              <div
                className={styles.menuGroup}
                key={group.id}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setSelection({ id: group.id, path });
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType !== "mouse" || event.currentTarget.querySelector(":focus-visible")) return;
                  setSelection((previous) => previous?.id === group.id ? null : previous);
                }}
              >
                <button
                  type="button"
                  className={styles.link}
                  aria-expanded={expanded}
                  aria-controls={`site-nav-${group.id}`}
                  data-current={group.links.some((link) => link.href === currentHref)}
                  onClick={(event) => {
                    const mouse = event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType === "mouse";
                    setSelection(expanded && !mouse ? null : { id: group.id, path });
                  }}
                >
                  <Icon icon={group.icon} size={16} />
                  {group.label}
                  <Icon icon={ArrowDown01Icon} className={styles.chevron} size={14} />
                </button>
                <div id={`site-nav-${group.id}`} className={styles.dropdown} data-open={expanded} inert={!expanded}>
                  <ul className={styles.dropdownLinks}>
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className={styles.dropdownLink}
                          aria-current={currentHref === link.href ? "page" : undefined}
                          onNavigate={() => setSelection(null)}
                        >
                          <span className={styles.linkIcon}><Icon icon={link.icon} size={19} /></span>
                          <span>
                            <strong>{link.label}</strong>
                            <small>{link.description}</small>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div
                    aria-hidden="true"
                    className={styles.dropdownArt}
                    style={{ backgroundImage: `url("${group.art}")` }}
                  />
                </div>
              </div>
            );
          })}
          <Link href={DASHBOARD.href} className={styles.link} aria-current={currentHref === DASHBOARD.href ? "page" : undefined} onNavigate={() => setSelection(null)}><Icon icon={DASHBOARD.icon} size={15}/>{DASHBOARD.label}</Link>
          <Link href={ABOUT.href} className={styles.link} aria-current={currentHref === ABOUT.href ? "page" : undefined} onNavigate={() => setSelection(null)}>
            <Icon icon={ABOUT.icon} size={15} />
            {ABOUT.label}
          </Link>
        </nav>

        <div className={styles.utilities}>
          <Link href="/surahs#search" className={styles.utility} aria-label="بحث">
            <Icon icon={Search01Icon} size={17} />
          </Link>
          <ModeSwitch />
          <a href={accountHref} className={styles.accountButton} title={account?.oauthReady===false?"ربط Discord غير مهيأ بعد؛ ستظهر المعاينة":"تسجيل الدخول بحساب Discord"}><Icon icon={account?.authenticated?UserCircleIcon:Login02Icon} size={16}/><span>{accountLabel}</span></a>
        </div>
      </div>

      <dialog
        id="site-navigation-drawer"
        data-site-menu
        className={styles.drawer}
        ref={drawer}
        aria-labelledby="site-navigation-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) drawer.current?.close();
        }}
        onClose={() => {
          setOpen(false);
          menuButton.current?.focus({ preventScroll: true });
        }}
      >
        <div className={styles.drawerInner}>
          <div className={styles.drawerHead}>
            <h2 id="site-navigation-title">أقسام الموقع</h2>
            <button
              type="button"
              className={styles.menuButton}
              aria-label="إغلاق القائمة"
              onClick={() => drawer.current?.close()}
            >
              <Icon icon={Cancel01Icon} size={18} />
            </button>
          </div>
          <nav className={styles.drawerLinks} aria-label="كل الأقسام">
            <Link href={HOME.href} className={styles.sheetLink} aria-current={currentHref === HOME.href ? "page" : undefined} onNavigate={() => drawer.current?.close()}>
              <Icon icon={HOME.icon} size={18} />
              {HOME.label}
            </Link>
            {GROUPS.map((group) => (
              <section className={styles.drawerGroup} key={group.id} aria-labelledby={`drawer-${group.id}`}>
                <h3 id={`drawer-${group.id}`}>{group.label}</h3>
                {group.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={styles.sheetLink}
                    aria-current={currentHref === link.href ? "page" : undefined}
                    onNavigate={() => drawer.current?.close()}
                  >
                    <Icon icon={link.icon} size={18} />
                    <span>{link.label}</span>
                  </Link>
                ))}
              </section>
            ))}
            <section className={styles.drawerGroup} aria-labelledby="drawer-account"><h3 id="drawer-account">الحساب</h3><Link href={DASHBOARD.href} className={styles.sheetLink} onNavigate={()=>drawer.current?.close()}><Icon icon={DASHBOARD.icon} size={18}/>{DASHBOARD.label}</Link><a href={accountHref} className={styles.sheetLink} onClick={()=>drawer.current?.close()}><Icon icon={account?.authenticated?UserCircleIcon:Login02Icon} size={18}/>{accountLabel}</a>{account?.oauthReady===false&&<small className={styles.accountNote}>ربط Discord غير مهيأ بعد.</small>}</section>
            <Link href={ABOUT.href} className={styles.sheetLink} aria-current={currentHref === ABOUT.href ? "page" : undefined} onNavigate={() => drawer.current?.close()}>
              <Icon icon={ABOUT.icon} size={18} />
              {ABOUT.label}
            </Link>
          </nav>
        </div>
      </dialog>
    </header>
  );
}



