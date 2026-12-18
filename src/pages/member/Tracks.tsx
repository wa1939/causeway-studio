import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MemberLayout } from '@/components/layout/MemberLayout';
import { PageHead } from '@/components/studio/Shell';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Check, Building2, Users, Briefcase, ArrowLeftRight, Sprout, LayoutGrid, type LucideIcon } from 'lucide-react';
import { TRACK_LABELS } from '@/types/auth';
import type { Database } from '@/integrations/supabase/types';

type TrackType = Database['public']['Enums']['track_type'];

type TrackOption = { id: TrackType; name: string; description: string; icon: LucideIcon };

const TRACKS: TrackOption[] = [
  { id: 'group_projects', name: TRACK_LABELS.group_projects.ar, description: 'مشاريع جماعية مع أعضاء آخرين نحو عرض أو منتج مشترك.', icon: Building2 },
  { id: 'learning_circles', name: TRACK_LABELS.learning_circles.ar, description: 'حلقة تعلم أسبوعية بالقراءة والنقاش وتطبيق عملي.', icon: Users },
  { id: 'mentoring', name: TRACK_LABELS.mentoring.ar, description: 'جلسات دورية مع موجّه يرافقك في مشروعك أو تعلّمك.', icon: Briefcase },
  { id: 'workshops', name: TRACK_LABELS.workshops.ar, description: 'ورش عملية قصيرة تكتسب منها مهارة محددة بنتيجة معلنة.', icon: ArrowLeftRight },
  { id: 'challenges', name: TRACK_LABELS.challenges.ar, description: 'تحديات محددة المدة بفريق وحكام ونتائج معلنة في نهاية الموسم.', icon: Sprout },
  { id: 'tasks', name: TRACK_LABELS.tasks.ar, description: 'مهام قصيرة منشورة من مسؤولي المهام تختار منها وتعمل عليها بإيقاعك.', icon: LayoutGrid },
];


export default function TracksPage() {
  const navigate = useNavigate();
  const { memberId, refreshAuth, isAdmin, user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedTracks, setSelectedTracks] = useState<TrackType[]>([]);
  const [existingPreferences, setExistingPreferences] = useState<any[]>([]);
  useEffect(() => {
    async function fetchData() {
      if (!memberId) { setIsLoading(false); return; }
      const { data: preferences } = await supabase.from('track_preferences').select('*').eq('member_id', memberId);
      if (preferences) { setExistingPreferences(preferences); setSelectedTracks(preferences.map((p) => p.track)); }
      setIsLoading(false);
    }
    fetchData();
  }, [memberId]);
  const isTrackEligible = (_track: TrackType): boolean => true;
  const handleToggleTrack = (trackId: TrackType) => setSelectedTracks((prev) => (prev.includes(trackId) ? prev.filter((id) => id !== trackId) : [...prev, trackId]));
const handleSave = async () => {
    if (!memberId) return;

    if (selectedTracks.length === 0) {
      toast.error('يرجى اختيار مسار واحد على الأقل');
      return;
    }

    setIsSaving(true);

    try {
      // Delete existing preferences
      await supabase
        .from('track_preferences')
        .delete()
        .eq('member_id', memberId);

      // Insert new preferences
      const preferences = selectedTracks.map((track, index) => ({
        member_id: memberId,
        track,
        priority: index + 1,
        is_eligible: isTrackEligible(track),
        status: 'applied',
        applied_at: new Date().toISOString(),
      }));

      const { error } = await supabase
        .from('track_preferences')
        .insert(preferences);

      if (error) throw error;

      // Update member status if needed
      await supabase
        .from('members')
        .update({ status: 'profile_complete' })
        .eq('id', memberId)
        .in('status', ['terms_accepted']);

      // Recalculate profile completion
      await supabase.rpc('calculate_profile_completion', { _member_id: memberId });

      // Log activity
      await supabase.from('activity_events').insert({
        member_id: memberId,
        user_id: user?.id,
        event_type: 'track_select',
        event_data: { tracks: selectedTracks },
        user_agent: navigator.userAgent,
      });

      await refreshAuth();
      toast.success('تم حفظ اختياراتك بنجاح');
      navigate('/member');
    } catch (error: any) {
      toast.error(error.message || 'فشل حفظ الاختيارات');
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <MemberLayout>
      <PageHead kicker="الاستوديو · المسارات" title="اختر ما تصنعه هذا الموسم." lede="ستة مسارات مفتوحة للجميع. اختر ما يناسب وقتك واهتمامك ورتّبها بحسب أولويتك — الأول هو الذي ستقترحه عليك المساحة أولًا." />
      {isLoading ? (
        <p className="flex items-center gap-2 py-10 text-[15px] text-ink-soft"><Loader2 className="h-4 w-4 animate-spin" />نحمّل اختياراتك…</p>
      ) : (
        <>
          <ol className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {TRACKS.map((tr, i) => {
              const on = selectedTracks.includes(tr.id);
              const rank = selectedTracks.indexOf(tr.id) + 1;
              return (
                <li key={tr.id}>
                  <button type="button" onClick={() => handleToggleTrack(tr.id)} aria-pressed={on} className={`flex h-full w-full flex-col border p-5 text-start transition-colors ${on ? 'sheet border-grape' : 'sheet-flat hover:border-ink/40'}`}>
                    <div className="flex items-center justify-between">
                      <span className="num text-[12px] font-semibold text-ink-soft">٠{['١', '٢', '٣', '٤', '٥', '٦'][i]}</span>
                      <span className={`flex h-7 w-7 items-center justify-center border text-[13px] font-bold ${on ? 'border-ink bg-ink text-canvas' : 'border-border text-ink-soft'}`}>{on ? (rank > 1 ? rank : <Check className="h-4 w-4" />) : '+'}</span>
                    </div>
                    <h2 className="mt-6 text-[20px] font-bold leading-tight">{tr.name}</h2>
                    <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{tr.description}</p>
                    <p className="mt-auto pt-5 text-[12px] text-ink-soft">{on ? `أولويتك رقم ${rank}` : 'اضغط للاختيار'}</p>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-8 flex flex-col gap-4 border-t border-ink/70 pt-5 md:flex-row md:items-center md:justify-between">
            <p className="text-[14px] text-ink-soft">اخترت <b className="num text-ink">{selectedTracks.length}</b> من {TRACKS.length} مسارات. ترتيب اختيارك هو ترتيب أولويتك.</p>
            <div className="flex gap-2"><button type="button" onClick={() => navigate('/member')} className="btn-line">لاحقًا</button><button type="button" onClick={handleSave} disabled={isSaving || selectedTracks.length === 0} className="btn-grape">{isSaving && <Loader2 className="h-4 w-4 animate-spin" />}حفظ المسارات</button></div>
          </div>
        </>
      )}
    </MemberLayout>
  );
}
