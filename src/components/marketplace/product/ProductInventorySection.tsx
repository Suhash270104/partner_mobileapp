import { Pressable, View } from 'react-native';
import type { ProductForm } from '../../../lib/marketplace/productForm';
import { normalizedTags } from '../../../lib/marketplace/productForm';
import { FormField, SectionCard, Text, ToggleRow, palette } from '../../ui';
import type { SectionProps } from '../formTypes';

const digits = (value: string) => value.replace(/\D/g, '');

/** Stock, order quantities, low-stock alert, enquiry switch, featured and tags (hand-off §8.1). */
type Props = SectionProps<ProductForm> & { availableTags: string[]; loadingTags: boolean };

export function ProductInventorySection({ form, errors, set, availableTags, loadingTags }: Props) {
  const selected = normalizedTags(form.tags);
  const toggleTag = (tag: string) => {
    const key = tag.toLocaleLowerCase();
    const next = selected.some(value => value.toLocaleLowerCase() === key)
      ? selected.filter(value => value.toLocaleLowerCase() !== key)
      : [...selected, tag];
    set('tags', next.join(', '));
  };

  return <SectionCard title="Inventory">
    <View style={{ gap: 14 }}>
      <FormField label="Stock quantity" value={form.stockQuantity} onChangeText={v => set('stockQuantity', digits(v))} keyboardType="numeric" error={errors.stockQuantity} />
      <FormField label="Minimum order quantity" value={form.minOrderQuantity} onChangeText={v => set('minOrderQuantity', digits(v))} keyboardType="numeric" error={errors.minOrderQuantity} />
      <FormField label="Maximum order quantity (optional)" value={form.maxOrderQuantity} onChangeText={v => set('maxOrderQuantity', digits(v))} keyboardType="numeric" error={errors.maxOrderQuantity} />
      <FormField label="Low-stock alert at" value={form.lowStockThreshold} onChangeText={v => set('lowStockThreshold', digits(v))} keyboardType="numeric" error={errors.lowStockThreshold} helper="You will see an alert when stock falls to this number." />
      <ToggleRow label="Accepting enquiries" value={form.inStock} onChange={v => set('inStock', v)} helper="Turn off to pause enquiries without unpublishing." />
      <ToggleRow label="Feature this product" value={form.isFeatured} onChange={v => set('isFeatured', v)} />
      <FormField label="Tags" value={form.tags} onChangeText={v => set('tags', v)} placeholder="Type tags separated by commas" helper="New tags are saved with this merchant?s product and appear in the suggestions next time." />
      <View style={{ gap: 8 }}>
        <Text style={{ color: palette.body, fontSize: 12.5, fontWeight: '700' }}>Available tags</Text>
        {loadingTags ? <Text style={{ color: palette.muted, fontSize: 12 }}>Loading this store?s saved tags?</Text>
          : availableTags.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {availableTags.map(tag => {
              const active = selected.some(value => value.toLocaleLowerCase() === tag.toLocaleLowerCase());
              return <Pressable key={tag} onPress={() => toggleTag(tag)} accessibilityRole="button" accessibilityState={{ selected: active }}
                style={{ minHeight: 36, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 18, borderWidth: 1, borderColor: active ? palette.green : palette.line, backgroundColor: active ? palette.greenSoft : '#fff' }}>
                <Text style={{ color: active ? palette.greenText : palette.body, fontSize: 12, fontWeight: '700' }}>{tag}</Text>
              </Pressable>;
            })}
          </View>
          : <Text style={{ color: palette.muted, fontSize: 12 }}>No saved tags yet. Type a tag and save the product to add it to this merchant?s suggestions.</Text>}
      </View>
    </View>
  </SectionCard>;
}
