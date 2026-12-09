import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Dimensions, Keyboard, PanResponder, Platform, Pressable, View } from 'react-native';
import { Text } from '../ui/AppText';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo } from '../ui/BrandLogo';
import { TopAvatar } from '../ui/TopAvatar';
import { brandAcf, brandLanguages, mix, onBrandChange } from '../ui/brand';
import { AcfButton } from '../features/acf/AcfUI';
import { useApp } from '../app/runtime';
import { splitMenu, type MenuItem } from '../auth/menu';
import { useDesign } from '../ui/design';
import { ParallaxCtx } from '../ui/AppScroll';
import { GradientFill } from '../ui/GradientFill';
import { useReduceMotion } from '../ui/motion';
import { StatusBar } from 'expo-status-bar';
import { OrphansSettingsScreen } from '../features/orphans/OrphansSettingsScreen';
import { PhotoUpdateScreen } from '../features/photoupdates/PhotoUpdateScreen';
import { PhotoUpdatesScreen } from '../features/photoupdates/PhotoUpdatesScreen';
import { ApplicationScreen } from '../features/applications/ApplicationScreen';
import { ApplicationsScreen } from '../features/applications/ApplicationsScreen';
import { SetupScreen } from '../features/admin/SetupScreen';
import { SystemScreen } from '../features/admin/SystemScreen';
import { UpdatesScreen } from '../features/admin/UpdatesScreen';
import { SecurityScreen } from '../features/admin/SecurityScreen';
import { NotificationsScreen, openTarget } from '../features/notifications/NotificationsScreen';
import { targetFor } from '../features/notifications/links';
import { onLink } from '../features/notifications/linkBus';
import { WebsiteScreen } from '../features/website/WebsiteScreen';
import { AccountsScreen } from '../features/admin/AccountsScreen';
import { AttendanceScreen } from '../features/attendance/AttendanceScreen';
import { AuditScreen } from '../features/audit/AuditScreen';
import { DashboardScreen } from '../features/dashboard/DashboardScreen';
import { DepartmentsScreen, PartnerScreen } from '../features/departments/DepartmentsScreen';
import { PartnersScreen } from '../features/partners/PartnersScreen';
import { WorkScreen } from '../features/work/WorkScreen';
import { ReportScreen } from '../features/reports/ReportScreen';
import { PaymentsScreen } from '../features/money/PaymentsScreen';
import { ReportsScreen } from '../features/money/ReportsScreen';
import { ProjectsScreen } from '../features/projects/ProjectsScreen';
import { ChatInfoScreen } from '../features/chat/ChatInfoScreen';
import { ChatListScreen } from '../features/chat/ChatListScreen';
import { NewGroupScreen } from '../features/chat/NewGroupScreen';
import { RoomScreen } from '../features/chat/RoomScreen';
import { CurriculumScreen } from '../features/education/CurriculumScreen';
import { EduNewScreen } from '../features/education/EduNewScreen';
import { EducationScreen } from '../features/education/EducationScreen';
import { PlaceScreen } from '../features/education/PlaceScreen';
import { TeacherScreen } from '../features/education/TeacherScreen';
import { PerfReportScreen } from '../features/education/PerfReportScreen';
import { EduReportsScreen } from '../features/education/EduReportsScreen';
import { FilesScreen } from '../features/files/FilesScreen';
import { FamilyScreen } from '../features/family/FamilyScreen';
import { HomeScreen } from '../features/HomeScreen';
import { OrphanFormScreen } from '../features/orphans/OrphanFormScreen';
import { PeopleScreen } from '../features/orphans/PeopleScreen';
import { PersonScreen } from '../features/orphans/PersonScreen';
import { SettingsScreen } from '../features/SettingsScreen';
import { isRTL, t } from '../i18n';
import { Banner, CircleButton, CountBadge, Row, Sheet } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { SyncChip } from '../ui/SyncChip';
import { ToastHost } from '../ui/toast';
import { color, shadow, space } from '../ui/theme';
import { PartnerBar, PARTNER_SECTIONS } from './partnerBar';
import { NavProvider, type Nav, type Route } from './stack';

/** A screen opened on top of the main sections. */
export function RouteView({ route }: { route: Route }) {
  switch (route.name) {
    case 'partner': return <PartnerScreen code={route.code} />;
    case 'people': return <PeopleScreen />;
    case 'person': return <PersonScreen id={route.id} />;
    case 'orphanForm': return <OrphanFormScreen id={route.id} />;
    case 'application': return <ApplicationScreen id={route.id} />;
    case 'education': return <EducationScreen />;
    case 'eduNew': return <EduNewScreen kind={route.kind} />;
    case 'teacher': return <TeacherScreen id={route.id} />;
    case 'perfReport': return <PerfReportScreen id={route.id} month={route.month} />;
    case 'eduReports': return <EduReportsScreen />;
    case 'place': return <PlaceScreen id={route.id} />;
    case 'curriculum': return <CurriculumScreen id={route.id} />;
    case 'room': return <RoomScreen id={route.id} />;
    case 'newGroup': return <NewGroupScreen />;
    case 'chatInfo': return <ChatInfoScreen id={route.id} />;
    case 'report': return <ReportScreen id={route.id} />;
    case 'setup': return <SetupScreen />;
    case 'photoUpdate': return <PhotoUpdateScreen id={route.id} />;
    case 'orphansSettings': return <OrphansSettingsScreen />;
    case 'notifications': return <NotificationsScreen />;
  }
}

export function Section({ id, open }: { id: string; open: (id: string) => void }) {
  switch (id) {
    case 'dashboard': return <DashboardScreen />;
    case 'departments': return <DepartmentsScreen />;
    case 'applications': return <ApplicationsScreen />;
    case 'photoupdates': return <PhotoUpdatesScreen />;
    case 'family': return <FamilyScreen />;
    case 'mine': return <PerfReportScreen section />;
    case 'files': return <FilesScreen />;
    case 'users': return <AccountsScreen />;
    case 'system': return <SystemScreen />;
    case 'website': return <WebsiteScreen />;
    case 'security': return <SecurityScreen />;
    case 'updates': return <UpdatesScreen />;
    case 'chat': return <ChatListScreen />;
    case 'payments': return <PaymentsScreen />;
    case 'projects': return <ProjectsScreen />;
    case 'reports': return <ReportsScreen />;
    case 'audit': return <AuditScreen />;
    case 'attendance': return <AttendanceScreen />;
    case 'work': return <WorkScreen />;
    case 'partners': return <PartnersScreen />;
    case 'settings': return <SettingsScreen />;
    default: return <HomeScreen section={id} onOpen={open} />;   // later phases
  }
}

/** Top bar + role-filtered pill menu + floating tab bar + More sheet, and the screens opened on top (profile, wizard, …). */
const BAR_H = 59, SHEET_R = 52;   // icons only (UPDATE-157): 13 above the icons, 27 icon, 9 below, plus the home indicator

/** True while the on-screen keyboard is open (the bar hides then). */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const b = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return open;
}

export function Shell() {
  const app = useApp();
  const [current, setCurrent] = useState('dashboard');
  const [stack, setStack] = useState<Route[]>([]);
  const insets = useSafeAreaInsets();
  const perms = app.user?.permissions ?? [];
  const design = useDesign();
  const [moreOpen, setMoreOpen] = useState(false);
  const beta = design === 'beta';
  const keyboard = useKeyboardOpen();
  const [, brandTick] = useState(0);
  useEffect(() => onBrandChange(() => brandTick((n) => n + 1)), []);
  // ACF floats over the staff screens when the System Admin turned it on; not for orphans, families or sponsored teachers (UPDATE-152)
  const acfOn = !!brandAcf()?.staff && !perms.includes('family.view_own') && !perms.includes('teacher.self');
  const reduce = useReduceMotion();
  const topH = insets.top + 64;                 // the top bar's height, under the status bar
  const heroH = topH + 54;
  const [scrollY] = useState(() => new Animated.Value(0));
  const [scrolled, setScrolled] = useState(false);   // the page has slid about 60 px: the status bar area takes the page colour
  const onY = useCallback((y: number) => setScrolled(y > 150), []);   // the status bar keeps the accent until the header has scrolled away (UPDATE-145)
  const para = useMemo(() => ({ scrollY, gap: topH + 9, onY }), [scrollY, topH, onY]);
  const { tabs, more: rest } = splitMenu(perms);
  const go = (m: MenuItem) => { setStack([]); setCurrent(m.id); setMoreOpen(false); scrollY.setValue(0); setScrolled(false); };
  const label = (m: MenuItem) => t(m.label);
  const inMore = rest.some((m) => m.id === current);
  // the Departments tab stays lit on Orphans, Applications, Photo updates, Reports (for people with the orphans department), a profile and Orphans settings
  const DEPT_ROUTES = ['people', 'person', 'orphanForm', 'education', 'teacher', 'place', 'curriculum', 'eduNew', 'orphansSettings', 'partner', 'application', 'photoUpdate', 'report'];
  const topRoute = stack[stack.length - 1];
  const litId = topRoute ? (DEPT_ROUTES.includes(topRoute.name) ? 'departments' : ['room', 'newGroup', 'chatInfo'].includes(topRoute.name) ? 'chat' : current)
    : (['applications', 'photoupdates'].includes(current) || (current === 'reports' && perms.includes('children.view'))) ? 'departments' : current;

  const nav = useMemo<Nav>(() => ({
    push: (r) => setStack((s) => [...s, r]),
    pop: () => setStack((s) => s.slice(0, -1)),
    replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
    openSection: (id) => { setStack([]); setCurrent(id); },
  }), []);
  const onBack = useCallback(() => {
    if (stack.length) { setStack((s) => s.slice(0, -1)); return true; }
    if (current !== 'dashboard') { setCurrent('dashboard'); return true; }
    return false;
  }, [stack.length, current]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => sub.remove();
  }, [onBack]);
  const permsRef = useRef(perms); useEffect(() => { permsRef.current = app.user?.permissions ?? []; }, [app.user?.permissions]);
  useEffect(() => onLink((url) => { openTarget(nav, targetFor(url), permsRef.current); }), [nav]);
  const top = stack[stack.length - 1];
  // swipe from the edge of the screen to go back, as on any iPhone app (from the right edge in Arabic)
  const swipe = useMemo(() => {
    const fromEdge = (x0: number) => (isRTL() ? x0 > Dimensions.get('window').width - 30 : x0 < 30);
    const forward = (dx: number) => (isRTL() ? -dx : dx);
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => fromEdge(g.x0) && forward(g.dx) > 14 && Math.abs(g.dy) < Math.abs(g.dx),
      onPanResponderRelease: (_e, g) => { if (forward(g.dx) > 70 || forward(g.vx) > 0.6) setStack((s) => s.slice(0, -1)); },
      onPanResponderTerminationRequest: () => false,
    });
  }, []);

  return (
    <NavProvider value={nav}>
      <View style={{ flex: 1, backgroundColor: top ? color.bg : color.lime }}>
        {top ? (
          <SafeAreaView edges={['top']} style={{ flex: 1 }} {...swipe.panHandlers}>
            <RouteView route={top} />
          </SafeAreaView>
        ) : (
          <>
          {/* the page is a sheet with deep rounded corners sitting on the accent bar (RN-ROUND-BOTTOM-NAVBAR) */}
          <View style={{ flex: 1, backgroundColor: color.bg, borderBottomLeftRadius: SHEET_R, borderBottomRightRadius: SHEET_R, overflow: 'hidden' }}>
            {beta ? (
              <>
                <StatusBar style={!scrolled && color.onAccent === '#ffffff' ? 'light' : 'dark'} />
                {scrolled ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, end: 0, height: insets.top, backgroundColor: color.bg, zIndex: 5 }} /> : null}
                {/* the hero: the accent gradient behind everything, moving at half the scroll speed and fading out */}
                <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, end: 0, height: heroH, overflow: 'hidden',
                  opacity: reduce ? 1 : scrollY.interpolate({ inputRange: [0, 40, 170], outputRange: [1, 1, 0], extrapolate: 'clamp' }),
                  transform: [{ translateY: reduce ? 0 : scrollY.interpolate({ inputRange: [0, heroH * 2], outputRange: [0, -heroH], extrapolate: 'clamp' }) }] }}>
                  <GradientFill from={mix(color.lime, '#ffffff', 0.45)} to={color.lime} angle={160} stop={0.8} />
                </Animated.View>
                <View style={{ flex: 1 }}>
                  <ParallaxCtx.Provider value={reduce ? { ...para, scrollY } : para}>
                    <Section id={current} open={(id) => setCurrent(id)} />
                  </ParallaxCtx.Provider>
                </View>
                {/* the top bar is part of the page: it leaves at normal speed. Only the bell and the profile picture are on it. */}
                <Animated.View pointerEvents="box-none" style={{ position: 'absolute', top: 0, start: 0, end: 0, height: topH, paddingTop: insets.top, paddingHorizontal: space.lg, justifyContent: 'center',
                  transform: [{ translateY: scrollY.interpolate({ inputRange: [0, 600], outputRange: [0, -600], extrapolate: 'clamp' }) }] }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <View style={{ width: 43, height: 43, borderRadius: 14, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' }}><BrandLogo size={34} radius={9} /></View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontWeight: '700', color: color.onAccent }}>{t('brand')}</Text>
                      <Text numberOfLines={1} style={{ fontSize: 12, color: color.onAccent, opacity: 0.8 }}>{t('staff')}</Text>
                    </View>
                    {app.sync.waiting > 0 || app.sync.failed > 0 || app.sync.expired ? <SyncChip state={app.sync} onPress={() => setCurrent('settings')} /> : null}
                    <Pressable testID="bell" accessibilityRole="button" accessibilityLabel={t('notif_title')} onPress={() => setStack((s) => (s[s.length - 1]?.name === 'notifications' ? s : [...s, { name: 'notifications' }]))}
                      style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.28)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.42)', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="bell" size={20} tint={color.onAccent} />
                      <CountBadge n={app.notices} style={{ backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#ffffff' }} />
                    </Pressable>
                    {brandLanguages().length > 1 && current !== 'dashboard' ? (
                      <Pressable testID="langToggle" accessibilityRole="button" accessibilityLabel={t('lang_btn')} onPress={() => void app.changeLanguage(app.lang === 'ar' ? 'en' : 'ar')}
                        style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.28)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.42)', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="globe" size={20} tint={color.onAccent} />
                      </Pressable>
                    ) : null}
                    <Pressable testID="profile" accessibilityRole="button" accessibilityLabel={t('n_set')} onPress={() => setCurrent('settings')}><TopAvatar id={app.user?.id} v={app.user?.avatar} size={42} ring="rgba(255,255,255,0.7)" /></Pressable>
                  </View>
                </Animated.View>
                {!app.online || (app.sync.expired && app.sync.waiting > 0) ? (
                  <View pointerEvents="none" style={{ position: 'absolute', start: space.lg, end: space.lg, bottom: 22 }}>
                    {!app.online ? <Banner text={t('stale')} /> : <Banner kind="bad" text={t('expired_bar')} />}
                  </View>
                ) : null}
              </>
            ) : (
              <>
            <SafeAreaView edges={['top']} style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <View style={{ width: 43, height: 43, borderRadius: 14, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center', ...shadow }}>
                  <BrandLogo size={34} radius={9} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontWeight: '700', color: color.ink }}>{t('brand')}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 12, color: color.muted }}>{t('staff')}</Text>
                </View>
                <SyncChip state={app.sync} onPress={() => setCurrent('settings')} />
                <CircleButton icon="bell" label={t('notif_title')} onPress={() => setStack((s) => (s[s.length - 1]?.name === 'notifications' ? s : [...s, { name: 'notifications' }]))} testID="bell" badge={app.notices} dot={app.sync.failed > 0 || app.sync.expired} />
                {brandLanguages().length > 1 && current !== 'dashboard' ? <CircleButton icon="globe" label={t('lang_btn')} onPress={() => void app.changeLanguage(app.lang === 'ar' ? 'en' : 'ar')} testID="langToggle" /> : null}
                <Pressable accessibilityRole="button" accessibilityLabel={t('n_set')} onPress={() => setCurrent('settings')}><TopAvatar id={app.user?.id} v={app.user?.avatar} size={42} /></Pressable>
              </View>
            </SafeAreaView>

            {!app.online ? <View style={{ paddingHorizontal: space.lg }}><Banner text={t('stale')} /></View> : null}
            {app.sync.expired && app.sync.waiting > 0 ? <View style={{ paddingHorizontal: space.lg, marginTop: space.sm }}><Banner kind="bad" text={t('expired_bar')} /></View> : null}
            {PARTNER_SECTIONS.includes(current) ? <PartnerBar /> : null}

            <View style={{ flex: 1 }}>
              <Section id={current} open={(id) => setCurrent(id)} />
            </View>
              </>
            )}

          </View>
            {/* the round bar: flush with the bottom of the screen in the accent, an icon over a small label, the open place bold; hidden while the keyboard is open */}
            {keyboard ? null : (
              <View testID="tabBar" style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: color.lime, paddingTop: 13, paddingHorizontal: 6, paddingBottom: 9 + insets.bottom, height: BAR_H + insets.bottom }}>
                {tabs.map((m) => {
                  const isMore = m.id === '__more';
                  const on = isMore ? (inMore || moreOpen) && !topRoute : litId === m.id;
                  return (
                    <Pressable key={m.id} testID={isMore ? 'tab-more' : `tab-${m.id}`} accessibilityRole="tab" accessibilityLabel={label(m)} accessibilityState={{ selected: on }} onPress={() => (isMore ? setMoreOpen(true) : go(m))}
                      hitSlop={6} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 }}>
                      {/* icons only; the name stays for screen readers. Only the icon fades, never the red count. */}
                      <View style={{ opacity: on ? 1 : 0.62 }}><Icon name={m.icon} size={27} tint={color.onAccent} stroke={on ? 2.3 : 1.8} /></View>
                      {m.id === 'chat' ? <CountBadge n={app.unread} style={{ top: -2, end: undefined, start: '50%', marginStart: 6, backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#ffffff', height: 20, minWidth: 20, borderRadius: 10 }} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        )}

        {acfOn && !top ? <AcfButton section={current} topBar={insets.top + 70} barTop={Dimensions.get('window').height - BAR_H - insets.bottom} hidden={keyboard} /> : null}

        <Sheet visible={moreOpen} title={t('n_more')} onClose={() => setMoreOpen(false)}>
          {rest.map((m) => <Row key={m.id} testID={`more-${m.id}`} icon={m.icon} title={label(m)} onPress={() => go(m)} />)}
        </Sheet>

        <ToastHost />
      </View>
    </NavProvider>
  );
}
