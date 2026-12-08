import React, { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { getLang, locale, t } from '../../i18n';
import { BarChart, Loading, PillRow, SelectField } from '../../ui/extra';
import { Banner, Body, Button, Card, Chip, H1, Row } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { AddressSheet, AllAddresses, AllEvents, BlockSheet, EventRow } from './SecuritySheets';
import { chartBars, countryName, device, flag, num } from './security';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

const H = { fontSize: 18, fontWeight: '700' as const, color: color.ink };
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString(locale()) : '');
const ACT: Record<string, string> = { block: 'cf_a_block', managed_challenge: 'cf_a_challenge', challenge: 'cf_a_challenge', jschallenge: 'cf_a_challenge', js_challenge: 'cf_a_challenge', log: 'cf_a_log', allow: 'cf_a_allow', skip: 'cf_a_allow', bypass: 'cf_a_allow' };
const SRC: Record<string, string> = { ip: 'cf_s_rule', iprange: 'cf_s_rule', asn: 'cf_s_rule', country: 'cf_s_rule', accessrules: 'cf_s_rule', firewallrules: 'cf_s_custom', firewallcustom: 'cf_s_custom', ratelimit: 'cf_s_rate', firewallratelimit: 'cf_s_rate', botfight: 'cf_s_bot', botmanagement: 'cf_s_bot', bic: 'cf_s_check', securitylevel: 'cf_s_level', l7ddos: 'cf_s_ddos', waf: 'cf_s_managed', firewallmanaged: 'cf_s_managed', uablock: 'cf_s_ua' };
const label = (map: Record<string, string>, v: string) => { const k = map[String(v || '').toLowerCase()]; return k ? t(k) : String(v || ''); };

/** Security (System Admin only): who reaches the server, from where, what was refused, the block list (by hand), alerts, and Cloudflare's own figures. Needs a connection; nothing is saved on the phone. */
export function SecurityScreen() {
  const app = useApp();
  const lang = getLang();
  const [range, setRange] = useState('today');
  const [addr, setAddr] = useState<string | null>(null);
  const [block, setBlock] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'addresses' | 'events' | null>(null);
  const o = useResource<any>(`system/traffic?range=${range}`, { cache: false });
  const bl = useResource<{ blocks: any[] }>('system/traffic/blocks', { cache: false });
  const cf = useResource<any>(`system/traffic/cloudflare?range=${range}`, { cache: false });
  const d = o.data;
  const blocks = bl.data?.blocks ?? [];
  const { reload: reloadO } = o;
  const { reload: reloadB } = bl;
  useEffect(() => { const id = setInterval(() => { reloadO(); reloadB(); }, 30000); return () => clearInterval(id); }, [reloadO, reloadB]);   // stays current while open
  const reloadAll = () => { o.reload(); bl.reload(); };

  async function save(body: Record<string, unknown>) {
    try { await app.engine.write('PATCH', 'system/traffic/settings', body, { online: true }); toast(t('sc_saved')); } catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
    o.reload();
  }
  async function unblock(b: any) {
    try { const r = await app.engine.write('DELETE', `system/traffic/blocks/${b.id}`, undefined, { online: true }); toast(r.data?.warning || t('sc_unblocked_ok')); reloadAll(); }
    catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  async function retry(b: any) {
    try { await app.engine.write('POST', `system/traffic/blocks/${b.id}/cloudflare`, {}, { online: true }); toast(t('sc_cfs_ok')); } catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
    reloadAll();
  }

  if (!d) return <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, flexGrow: 1, justifyContent: 'center' }}>{o.loading ? <Loading /> : <StatusScreen text={app.online ? o.error : null} onRetry={o.reload} />}</AppScroll>;
  const st = d.settings;
  const tot = d.totals;
  const c = cf.data;
  const tile = (k: string, v: number) => <View key={k} style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: color.card, borderRadius: 16, padding: space.md }}><Text style={{ color: color.muted, fontSize: 12 }}>{t(k)}</Text><Text style={{ fontSize: 22, fontWeight: '700', color: color.ink }}>{num(v, lang)}</Text></View>;
  const sw = (on: boolean, k: string, labelKey: string, note: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: 6 }}>
      <View style={{ flex: 1 }}><Text style={{ fontWeight: '600', color: color.ink }}>{t(labelKey)}</Text><Text style={{ color: color.muted, fontSize: 13 }}>{t(note)}</Text></View>
      <Switch testID={`sw-${k}`} accessibilityLabel={t(labelKey)} value={on} onValueChange={(v) => void save({ [k]: v })} trackColor={{ true: color.lime }} />
    </View>
  );

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 160 }} keyboardShouldPersistTaps="handled">
      <View><H1>{t('sc_title')}</H1><Body muted>{t('sc_note', { n: st.retention_days })}</Body></View>
      {!d.via_cloudflare && !tot.countries ? <Body muted>{t('sc_cf_note')}</Body> : null}
      <PillRow items={['today', '7d', '30d'].map((k) => ({ k, label: t(`sc_r_${k}`) }))} value={range} onChange={setRange} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {tile('sc_requests', tot.requests)}{tile('sc_visitors', tot.visitors)}{tile('sc_countries', tot.countries)}{tile('sc_signins', tot.signins)}{tile('sc_failed', tot.failed)}{tile('sc_blocked', tot.blocked)}{tile('sc_throttled', tot.throttled)}
      </View>
      <Card><Text style={H}>{t(d.daily ? 'sc_chart_d' : 'sc_chart_h')}</Text><BarChart bars={chartBars(d.series, d.daily, lang)} height={110} /></Card>

      <Card>
        <Text style={H}>{t('sc_by_country')}</Text>
        {d.countries.length === 0 ? <Body muted>{t('sc_none')}</Body> : d.countries.map((x: any, i: number) => <Row key={`${x.code}${i}`} title={`${flag(x.code)} ${countryName(x.code, lang, t('sc_unknown'))}`} subtitle={t('sc_req_n', { n: num(x.requests, lang) })} trailing={<Text style={{ color: color.muted }}>{t(x.visitors === 1 ? 'sc_addr_1' : 'sc_addr_n', { n: x.visitors })}</Text>} />)}
      </Card>
      <Card>
        <Text style={H}>{t('sc_pages')}</Text>
        {d.paths.length === 0 ? <Body muted>{t('sc_none')}</Body> : d.paths.map((p: any) => <Row key={p.path} title={p.path} trailing={<Text style={{ color: color.muted }}>{num(p.requests, lang)}</Text>} />)}
      </Card>
      <Card>
        <Text style={H}>{t('sc_top')}</Text>
        {d.visitors.length === 0 ? <Body muted>{t('sc_none')}</Body> : d.visitors.map((v: any) => (
          <Row key={v.ip} title={`${v.ip}${v.ip === d.my_ip ? ` (${t('sc_you')})` : ''}${v.is_blocked ? ` · ${t('sc_is_blocked')}` : ''}`} subtitle={`${countryName(v.country, lang, t('sc_unknown'))} · ${t('sc_req_n', { n: num(v.requests, lang) })} · ${t('sc_last', { d: when(v.last_at) })}`} onPress={() => setAddr(v.ip)} />
        ))}
        <Button testID="allAddr" kind="ghost" title={t('sc_all')} onPress={() => setSheet('addresses')} />
      </Card>
      <Card>
        <Text style={H}>{t('sc_recent')}</Text>
        {d.events.length === 0 ? <Body muted>{t('sc_none')}</Body> : d.events.slice(0, 8).map((e: any) => <EventRow key={e.id} e={e} onIp={setAddr} />)}
        <Button testID="allEv" kind="ghost" title={t('sc_all_ev')} onPress={() => setSheet('events')} />
      </Card>

      <Card>
        <Text style={H}>{t('sc_blocks')}</Text>
        <Body muted>{t('sc_blocks_note')}</Body>
        <Button testID="blockBtn" title={t('sc_block_btn')} onPress={() => setBlock('')} disabled={!app.online} />
        {blocks.length === 0 ? <Body muted>{t('sc_no_blocks')}</Body> : blocks.map((b) => {
          const until = b.expires_at ? t(b.active ? 'sc_until' : 'sc_ended', { d: when(b.expires_at) }) : t('sc_forever');
          const cfs = b.cloudflare;
          return (
            <View key={b.id} style={{ opacity: b.active ? 1 : 0.6 }}>
              <Row title={b.ip} subtitle={[until, b.reason, b.by ? t('sc_by', { n: b.by }) : ''].filter(Boolean).join(' · ')} trailing={b.active ? <Button testID={`unblock-${b.id}`} kind="ghost" title={t('sc_unblock')} onPress={() => void unblock(b)} /> : undefined} />
              {cfs?.status === 'ok' ? <Text style={{ color: color.brand, fontSize: 13 }}>✓ {t('sc_cfs_ok')}</Text> : null}
              {cfs?.status === 'failed' ? <><Text style={{ color: color.danger, fontSize: 13 }}>{t('sc_cfs_failed', { m: cfs.error ?? '' })}</Text><Button kind="ghost" title={t('sc_retry')} onPress={() => void retry(b)} /></> : null}
              {cfs?.status === 'removing' ? <Text style={{ color: color.danger, fontSize: 13 }}>{t('sc_cfs_removing')}</Text> : null}
            </View>
          );
        })}
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Text style={H}>{t('sc_cf')}</Text>{c?.connected ? <Body muted>{t('sc_cf_sub', { t: c.at ? new Date(c.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit', hour12: true }) : '' })}</Body> : null}</View>
          <Button kind="ghost" title={t('sc_cf_refresh')} onPress={cf.reload} />
        </View>
        {!c ? (cf.loading ? <Loading text={t('sc_cf_asking')} /> : <Banner kind="bad" text={t('sc_cf_err', { m: cf.error ?? '' })} />) : !c.connected ? <Body muted>{t('sc_cf_off')}</Body> : (
          <>
            {c.errors?.totals ? <Banner kind="bad" text={t('sc_cf_err', { m: c.errors.totals })} /> : null}
            {c.totals ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{tile('sc_requests', c.totals.requests)}{tile('sc_cf_views', c.totals.page_views)}{tile(c.daily ? 'sc_cf_visitors_d' : 'sc_cf_visitors', c.totals.visitors)}{tile('sc_cf_threats', c.totals.threats)}</View> : null}
            {c.series?.length ? <BarChart bars={chartBars(c.series, c.daily, lang)} height={90} /> : null}
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('sc_by_country')}</Text>
            {(c.countries ?? []).length === 0 ? <Body muted>{t('sc_none')}</Body> : c.countries.map((x: any, i: number) => <Row key={`${x.code}${i}`} title={`${flag(x.code)} ${countryName(x.code, lang, t('sc_unknown'))}`} subtitle={x.threats ? t(x.threats === 1 ? 'sc_tip_th1' : 'sc_tip_th', { n: num(x.threats, lang) }) : undefined} trailing={<Text style={{ color: color.muted }}>{num(x.requests, lang)}</Text>} />)}
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('sc_pages')}</Text>
            {c.errors?.top ? <Body muted>{t('sc_cf_err', { m: c.errors.top })}</Body> : null}
            {c.notes?.top === 'last_24h' ? <Body muted>{t('sc_cf_24h')}</Body> : null}
            {(c.paths ?? []).map((p: any) => <Row key={p.path} title={p.path} trailing={<Text style={{ color: color.muted }}>{num(p.requests, lang)}</Text>} />)}
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('sc_top')}</Text>
            {(c.ips ?? []).map((v: any) => <Row key={v.ip} title={`${v.ip}${blocks.some((b) => b.active && b.ip === v.ip) ? ` · ${t('sc_is_blocked')}` : ''}`} subtitle={`${countryName(v.country, lang, t('sc_unknown'))} · ${t('sc_req_n', { n: num(v.requests, lang) })}`} onPress={() => setAddr(v.ip)} />)}
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('sc_cf_stopped')}</Text>
            {c.errors?.stopped ? <Body muted>{t('sc_cf_err', { m: c.errors.stopped })}</Body> : null}
            {(c.stopped ?? []).length === 0 && !c.errors?.stopped ? <Body muted>{t('sc_none')}</Body> : (c.stopped ?? []).map((e: any, i: number) => (
              <Row key={i} title={`${e.ip} ${e.method ? `${e.method} ` : ''}${e.path}`} subtitle={[when(e.at), label(SRC, e.source), e.user_agent ? device(e.user_agent) : ''].filter(Boolean).join(' · ')} trailing={<Chip text={label(ACT, e.action)} kind={e.action === 'block' ? 'bad' : 'default'} />} onPress={() => setAddr(e.ip)} />
            ))}
          </>
        )}
      </Card>

      <Card>
        <Text style={H}>{t('sc_settings')}</Text>
        {sw(st.logging, 'logging', 'sc_logging', 'sc_logging_note')}
        {sw(st.blocking, 'blocking', 'sc_blocking', 'sc_blocking_note')}
        <SelectField label={t('sc_keep')} value={String(st.retention_days)} options={[7, 14, 30, 60, 90].map((n) => ({ value: String(n), label: t('sc_days', { n }) }))} onChange={(v) => void save({ retention_days: Number(v) })} />
        {sw(st.alerts, 'alerts', 'sc_alerts', 'sc_alerts_note')}
        {st.alerts ? (
          <>
            <SelectField label={t('sc_al_failed')} value={String(st.alert_failed)} options={[5, 10, 20, 50].map((n) => ({ value: String(n), label: t('sc_per_hour', { n }) }))} onChange={(v) => void save({ alert_failed: Number(v) })} />
            <SelectField label={t('sc_al_refused')} value={String(st.alert_refused)} options={[20, 50, 100, 200].map((n) => ({ value: String(n), label: t('sc_per_hour', { n }) }))} onChange={(v) => void save({ alert_refused: Number(v) })} />
          </>
        ) : null}
      </Card>

      {addr ? <AddressSheet ip={addr} onClose={() => setAddr(null)} onBlock={(ip) => { setAddr(null); setBlock(ip); }} onChanged={reloadAll} /> : null}
      {block !== null ? <BlockSheet ip={block} cloudflare={!!d.cloudflare} onClose={() => setBlock(null)} onDone={() => { setBlock(null); toast(t('sc_blocked_ok')); reloadAll(); }} /> : null}
      {sheet === 'addresses' ? <AllAddresses range={range} myIp={d.my_ip} onClose={() => setSheet(null)} onPick={(ip) => { setSheet(null); setAddr(ip); }} /> : null}
      {sheet === 'events' ? <AllEvents range={range} onClose={() => setSheet(null)} onIp={(ip) => { setSheet(null); setAddr(ip); }} /> : null}
    </AppScroll>
  );
}
