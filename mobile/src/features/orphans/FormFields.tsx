import React from 'react';
import { View } from 'react-native';
import { getLang } from '../../i18n';
import { SelectField } from '../../ui/extra';
import { Field } from '../../ui/kit';
import { fieldLabel, optionLabel, type Group, type Values } from './form';
import { DateField } from '../../ui/DateField';

/** The fields of one group (step or section), built from the shared schema. */
export function FormFields({ group, values, onChange, errors }: { group: Group; values: Values; onChange: (k: string, v: string) => void; errors: Record<string, string> }) {
  const lang = getLang();
  return (
    <View>
      {group.fields.map((f) => {
        const label = fieldLabel(f, lang);
        if (f.t === 'sel') {
          const opts = (f.o ?? []).map((o) => ({ value: o[0], label: optionLabel(o, lang) }));
          if (values[f.k] && !opts.some((o) => o.value === values[f.k])) opts.push({ value: values[f.k], label: values[f.k] });   // an older free-text value is kept, never lost
          return <SelectField key={f.k} label={label} value={values[f.k] ?? ''} options={opts} onChange={(v) => onChange(f.k, v)} error={errors[f.k]} />;
        }
        if (f.t === 'date') return <DateField key={f.k} label={label} value={values[f.k] ?? ''} onChange={(v) => onChange(f.k, v)} error={errors[f.k]} testID={`f_${f.k}`} max={f.k === 'birth_date' ? new Date().toISOString().slice(0, 10) : undefined} />;
        return (
          <Field key={f.k} label={label} value={values[f.k] ?? ''} onChangeText={(v) => onChange(f.k, f.t === 'num' ? v.replace(/[^0-9]/g, '') : v)} error={errors[f.k]} testID={`f_${f.k}`}
            multiline={f.t === 'long'} numberOfLines={f.t === 'long' ? 3 : 1} maxLength={f.max}
            keyboardType={f.t === 'num' ? 'number-pad' : f.t === 'dec' ? 'decimal-pad' : f.t === 'tel' ? 'phone-pad' : 'default'}
            autoCapitalize={f.dir === 'ltr' || f.t === 'tel' ? 'none' : 'sentences'} />
        );
      })}
    </View>
  );
}

export const groupNote = (g: Group, lang: string) => (g.note ? (lang === 'ar' ? g.note.ar : g.note.en) : '');
