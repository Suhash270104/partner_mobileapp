import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Text } from '../../../components/AppText';
import { partnerApi, resolveMediaUrl, TechnicianBookingRecord } from '../../../lib/partnerApi';

const money = (value?: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value ?? 0);
const label = (value?: string) => (value || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, character => character.toUpperCase());

function dateLabel(date?: string, slot?: string) {
  const parsed = date ? new Date(date) : null;
  const dateText = parsed && !Number.isNaN(parsed.getTime())
    ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(parsed)
    : '';
  return [dateText, slot].filter(Boolean).join(' · ') || 'Date not available';
}

function PhotoGallery({ title, photos }: { title: string; photos: { imageId?: string; url: string }[] }) {
  if (!photos.length) return null;
  return <View style={styles.section}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
      {photos.map((photo, index) => <Image
        key={photo.imageId || `${title}-${index}`}
        source={{ uri: resolveMediaUrl(photo.url) }}
        style={styles.photo}
        contentFit="cover"
        transition={150}
        onError={() => console.warn(`Could not load technician job photo ${photo.imageId || index}`)}
      />)}
    </ScrollView>
  </View>;
}

export default function TechnicianHistoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [booking, setBooking] = useState<TechnicianBookingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBooking = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await partnerApi.technicianJobHistory();
      setBooking(result.bookings.find(item => (item._id || item.id) === id) || null);
      if (!result.bookings.some(item => (item._id || item.id) === id)) setError('This job could not be found in your history.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load this job.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => {
    void loadBooking();
  }, [loadBooking]));

  const address = booking?.customerDetails?.address;
  const addressText = [address?.flatNo, address?.street, address?.locality, address?.landmark ? `Near ${address.landmark}` : '', address?.city, address?.pincode].filter(Boolean).join(', ');

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Back"><Text style={styles.back}>‹</Text></Pressable>
      <Text style={styles.headerTitle}>Job details</Text>
    </View>
    {loading ? <View style={styles.state}><ActivityIndicator color="#07523e" /><Text style={styles.muted}>Loading job details…</Text></View>
      : error ? <View style={styles.state}><Text style={styles.error}>{error}</Text><Pressable style={styles.retry} onPress={() => void loadBooking()}><Text style={styles.retryText}>Try again</Text></Pressable></View>
        : booking ? <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.hero}>
            <View style={styles.heroRow}>
              <View style={styles.flex}>
                <Text style={styles.bookingNumber}>{booking.bookingNumber ? `#${booking.bookingNumber}` : 'Service job'}</Text>
                <Text style={styles.title}>{booking.serviceSnapshot?.title || label(booking.serviceCategory) || 'Service job'}</Text>
              </View>
              <Text style={styles.amount}>{money(booking.pricing?.totalAmount)}</Text>
            </View>
            <View style={styles.heroRow}>
              <Text style={styles.muted}>{dateLabel(booking.scheduledDate, booking.scheduledSlot)}</Text>
              <Text style={styles.status}>{label(booking.status)}</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Job information</Text>
            <DetailRow label="Service" value={booking.serviceSnapshot?.title || label(booking.serviceCategory) || '—'} />
            <DetailRow label="Status" value={label(booking.status)} />
            <DetailRow label="Scheduled" value={dateLabel(booking.scheduledDate, booking.scheduledSlot)} />
            <DetailRow label="Customer" value={booking.customerDetails?.name || '—'} />
            {!!addressText && <DetailRow label="Service address" value={addressText} />}
            {!!booking.problemDescription && <DetailRow label="Reported issue" value={booking.problemDescription} />}
            {!!booking.pricing?.paymentStatus && <DetailRow label="Payment" value={label(booking.pricing.paymentStatus)} />}
          </View>

          <PhotoGallery title="Before work" photos={booking.jobDocumentation?.beforePhotos || []} />
          <PhotoGallery title="After repair" photos={booking.jobDocumentation?.afterPhotos || []} />
          {!!booking.jobDocumentation?.workSummaryNote && <View style={styles.section}>
            <Text style={styles.sectionTitle}>Work notes</Text>
            <Text style={styles.note}>{booking.jobDocumentation.workSummaryNote}</Text>
          </View>}
        </ScrollView> : null}
  </SafeAreaView>;
}

function DetailRow({ label: rowLabel, value }: { label: string; value: string }) {
  return <View style={styles.detailRow}><Text style={styles.detailLabel}>{rowLabel}</Text><Text style={styles.detailValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f3fb' },
  header: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#ecefed' },
  back: { color: '#07523e', fontSize: 31, lineHeight: 34 },
  headerTitle: { color: '#123d31', fontSize: 19, fontWeight: '800' },
  content: { padding: 16, paddingBottom: 28, gap: 12 },
  hero: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#ebefed', padding: 16, gap: 14 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  flex: { flex: 1 },
  bookingNumber: { color: '#bd842d', fontSize: 14, fontWeight: '900' },
  title: { color: '#123d31', fontSize: 19, fontWeight: '800', marginTop: 4 },
  amount: { color: '#07523e', fontSize: 17, fontWeight: '900' },
  muted: { color: '#71817a', fontSize: 14 },
  status: { color: '#126744', backgroundColor: '#e6f5ed', overflow: 'hidden', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, fontWeight: '800' },
  section: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#ebefed', padding: 16 },
  sectionTitle: { color: '#123d31', fontSize: 17, fontWeight: '800', marginBottom: 12 },
  detailRow: { borderTopWidth: 1, borderTopColor: '#eef1ef', paddingVertical: 10, gap: 4 },
  detailLabel: { color: '#71817a', fontSize: 12, fontWeight: '700' },
  detailValue: { color: '#193d32', fontSize: 14, lineHeight: 20 },
  photos: { gap: 10 },
  photo: { width: 150, height: 150, borderRadius: 12, backgroundColor: '#e6ece9' },
  note: { color: '#33463f', fontSize: 14, lineHeight: 21 },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  error: { color: '#a13f34', fontSize: 15, textAlign: 'center' },
  retry: { backgroundColor: '#e8f4ee', borderRadius: 10, paddingVertical: 11, paddingHorizontal: 18 },
  retryText: { color: '#07523e', fontSize: 14, fontWeight: '800' },
});
