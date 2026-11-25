import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useApp } from '../app/runtime';
import { partnerName } from '../data/partners';
import { t } from '../i18n';
import { Banner, Chip, Row, Sheet } from '../ui/kit';
import { space } from '../ui/theme';
import { PartnerLogo } from '../features/partners/PartnerLogo';

/** Sections whose records belong to one partner (orphans, applications, education). */
export const PARTNER_SECTIONS = ['applications'];

/** The partner you are working in, shown as its logo alone. Tap it to choose another partner; a paused partner shows the pause note. */
export function PartnerBar() {
  const app = useApp();
  const [open, setOpen] = useState(false);
  const cur = app.partners.find((p) => p.code === app.partner);
  if (!cur) return null;
  const pres = app.can('partners.manage');
  const paused = cur.status === 'paused';
  const statusText = (s: string) => t(s === 'active' ? 'pt_s_active' : s === 'paused' ? 'pt_s_paused' : 'pt_s_not_setup');
  return (
    <View style={{ paddingHorizontal: space.lg, gap: space.sm, marginBottom: space.sm }}>
      <Pressable testID="partnerChip" accessibilityRole="button" accessibilityLabel={`${t('pt_working')} ${partnerName(cur, app.lang)}`}
        disabled={app.partners.length < 2} onPress={() => setOpen(true)} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
        <PartnerLogo plain code={cur.code} name={partnerName(cur, app.lang)} size={44} />
      </Pressable>
      {paused ? <Banner text={t(pres ? 'pt_paused_pres' : 'pt_paused_note', { n: partnerName(cur, app.lang) })} /> : null}
      <Sheet visible={open} title={t('pt_choose')} onClose={() => setOpen(false)}>
        {app.partners.map((p) => {
          const can = p.status === 'active' || (p.status === 'paused' && pres);
          return (
            <Row key={p.code} left={<PartnerLogo code={p.code} name={partnerName(p, app.lang)} size={40} />} title={partnerName(p, app.lang)} subtitle={p.code === cur.code ? t('pt_here') : undefined}
              trailing={<Chip text={statusText(p.status)} kind={p.status === 'active' ? 'ok' : 'default'} />}
              onPress={can ? () => { void app.selectPartner(p.code); setOpen(false); } : undefined} />
          );
        })}
      </Sheet>
    </View>
  );
}
