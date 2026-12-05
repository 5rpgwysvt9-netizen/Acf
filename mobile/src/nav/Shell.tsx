import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Dimensions, PanResponder, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../ui/AppText';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo } from '../ui/BrandLogo';
import { brandLanguages } from '../ui/brand';
import { useApp } from '../app/runtime';
import { splitMenu, type MenuItem } from '../auth/menu';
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
import { FilesScreen } from '../features/files/FilesScreen';
import { FamilyScreen } from '../features/family/FamilyScreen';
import { HomeScreen } from '../features/HomeScreen';
import { OrphanFormScreen } from '../features/orphans/OrphanFormScreen';
import { PeopleScreen } from '../features/orphans/PeopleScreen';
import { PersonScreen } from '../features/orphans/PersonScreen';
import { SettingsScreen } from '../features/SettingsScreen';
import { isRTL, t } from '../i18n';
import { Banner, CircleButton, CountBadge, Sheet, Row } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { SyncChip } from '../ui/SyncChip';
import { ToastHost } from '../ui/toast';
import { color, radius, shadow, space } from '../ui/theme';
import { PartnerBar, PARTNER_SECTIONS } from './partnerBar';
import { NavProvider, type Nav, type Route } from './stack';
import { PersonAvatar } from '../ui/PersonAvatar';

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
    case 'place': return <PlaceScreen id={route.id} />;
    case 'curriculum': return <CurriculumScreen id={route.id} />;
    case 'room': return <RoomScreen id={route.id} />;
    case 'newGroup': return <NewGroupScreen />;
    case 'chatInfo': return <ChatInfoScreen id={route.id} />;
    case 'report': return <ReportScreen id={route.id} />;
    case 'setup': return <SetupScreen />;
    case 'photoUpdate': return <PhotoUpdateScreen id={route.id} />;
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
export function Shell() {
  const app = useApp();
  const [current, setCurrent] = useState('dashboard');
  const [more, setMore] = useState(false);
  const [stack, setStack] = useState<Route[]>([]);
  const insets = useSafeAreaInsets();
  const perms = app.user?.permissions ?? [];
  const { core, more: rest } = splitMenu(perms);
  const go = (m: MenuItem) => { setStack([]); setCurrent(m.id); setMore(false); };
  const label = (m: MenuItem) => t(m.label);
  const inMore = rest.some((m) => m.id === current);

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
  useEffect(() => onLink((url) => openTarget(nav, targetFor(url))), [nav]);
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
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        {top ? (
          <SafeAreaView edges={['top']} style={{ flex: 1 }} {...swipe.panHandlers}>
            <RouteView route={top} />
          </SafeAreaView>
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
                {brandLanguages().length > 1 ? <CircleButton icon="globe" label={t('lang_btn')} onPress={() => void app.changeLanguage(app.lang === 'ar' ? 'en' : 'ar')} testID="langToggle" /> : null}
                <Pressable accessibilityRole="button" accessibilityLabel={t('n_set')} onPress={() => setCurrent('settings')}><PersonAvatar id={app.user?.id} v={app.user?.avatar} name={app.user?.name} size={42} /></Pressable>
              </View>
            </SafeAreaView>

            {!app.online ? <View style={{ paddingHorizontal: space.lg }}><Banner text={t('stale')} /></View> : null}
            {app.sync.expired && app.sync.waiting > 0 ? <View style={{ paddingHorizontal: space.lg, marginTop: space.sm }}><Banner kind="bad" text={t('expired_bar')} /></View> : null}
            {PARTNER_SECTIONS.includes(current) ? <PartnerBar /> : null}

            <View style={{ flex: 1 }}>
              <Section id={current} open={(id) => setCurrent(id)} />
            </View>

            {/* floating tab bar: Home first, then the role's places, More last */}
            <View pointerEvents="box-none" style={{ position: 'absolute', start: 0, end: 0, bottom: Math.max(insets.bottom, 12), alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', gap: 6, backgroundColor: color.card, borderRadius: radius.pill, padding: 6, borderWidth: 1, borderColor: color.line, ...shadow }}>
                {core.map((m) => {
                  const on = current === m.id;
                  return (
                    <Pressable key={m.id} testID={`tab-${m.id}`} accessibilityRole="tab" accessibilityLabel={label(m)} accessibilityState={{ selected: on }} onPress={() => go(m)}
                      style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.ink : 'transparent' }}>
                      <Icon name={m.icon} size={22} tint={on ? color.white : color.ink} />
                      {m.id === 'chat' ? <CountBadge n={app.unread} /> : null}
                    </Pressable>
                  );
                })}
                <Pressable testID="tab-more" accessibilityRole="button" accessibilityLabel={t('n_more')} onPress={() => setMore(true)}
                  style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: inMore ? color.ink : 'transparent' }}>
                  <Icon name="dots" size={22} tint={inMore ? color.white : color.ink} />
                </Pressable>
              </View>
            </View>
          </>
        )}

        <ToastHost />
        <Sheet visible={more} title={t('n_more')} onClose={() => setMore(false)}>
          <ScrollView automaticallyAdjustKeyboardInsets>
            {rest.map((m) => <Row key={m.id} icon={m.icon} title={label(m)} onPress={() => go(m)} />)}
            <Row icon="gear" title={t('n_set')} onPress={() => { setStack([]); setCurrent('settings'); setMore(false); }} />
          </ScrollView>
        </Sheet>
      </View>
    </NavProvider>
  );
}
