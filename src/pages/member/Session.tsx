import { useState, useEffect } from 'react';
import { MemberLayout } from '@/components/layout/MemberLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Users,
  Calendar,
  ExternalLink,
  Loader2,
  CheckCircle,
  Clock,
  MessageSquare,
  Target,
  Lightbulb,
  TrendingUp,
} from 'lucide-react';

export default function SessionPage() {
  const { memberId, isAdmin, isCoordinator, user } = useAuth();
  const [bookingUrl, setBookingUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [hasClicked, setHasClicked] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('setting_value')
        .eq('setting_key', 'session_booking_url')
        .single();

      if (error) throw error;
      setBookingUrl(data?.setting_value || '');
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const trackBookingClick = async () => {
    if (!memberId || !user) return;

    try {
      // Insert activity event
      await supabase.from('activity_events').insert({
        member_id: memberId,
        user_id: user.id,
        event_type: 'session_click' as any,
        event_data: { timestamp: new Date().toISOString() }
      });

      // Insert mock checkin record
      await supabase.from('sessions').insert({
        member_id: memberId,
        booking_link_clicked_at: new Date().toISOString(),
        status: 'pending'
      });

      setHasClicked(true);
      toast.success('تم تسجيل طلبك بنجاح');
    } catch (error) {
      console.error('Error tracking click:', error);
    }
  };

  const handleBookingClick = () => {
    trackBookingClick();
    if (bookingUrl) {
      window.open(bookingUrl, '_blank');
    }
  };

  // Admin/Account TaskLead preview mode
  if (!memberId && (isAdmin || isCoordinator)) {
    return (
      <MemberLayout>
        <Card className="border-yellow-500 bg-yellow-50">
          <CardContent className="py-8 text-center">
            <Users className="h-12 w-12 mx-auto mb-4 text-yellow-600" />
            <h2 className="text-xl font-bold mb-2">وضع المعاينة</h2>
            <p className="text-muted-foreground">
              أنت تتصفح كمشرف. هذه الصفحة تتيح للأعضاء حجز جلسات تدريبية.
            </p>
          </CardContent>
        </Card>
      </MemberLayout>
    );
  }

  if (isLoading) {
    return (
      <MemberLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </MemberLayout>
    );
  }

  return (
    <MemberLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Users className="h-8 w-8 text-primary" />
            الجلسات التدريبية
          </h1>
          <p className="text-muted-foreground">
            اختر موعدًا للتدرب والحصول على ملاحظات من المرشد
          </p>
        </div>

        {/* Benefits Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-full bg-primary/10">
                  <Target className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">تقييم شامل</h3>
                  <p className="text-sm text-muted-foreground">
                    احصل على ملاحظات مفصّلة على أدائك في الجلسة
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-full bg-green-100">
                  <Lightbulb className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold">نصائح عملية</h3>
                  <p className="text-sm text-muted-foreground">
                    نصائح مخصصة لتحسين إجاباتك وأسلوبك
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-full bg-blue-100">
                  <TrendingUp className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold">تطوير مستمر</h3>
                  <p className="text-sm text-muted-foreground">
                    تابع تقدمك وحسّن أداءك مع كل متابعة
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Booking Card */}
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-l from-primary/20 to-primary/5 p-6">
            <div className="flex items-center gap-4">
              <div className="p-4 rounded-full bg-primary/20">
                <Calendar className="h-10 w-10 text-primary" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">احجز موعدك الآن</h2>
                <p className="text-muted-foreground">
                  اختر الوقت المناسب لك من المواعيد المتاحة
                </p>
              </div>
            </div>
          </div>
          <CardContent className="p-6">
            {bookingUrl ? (
              <div className="space-y-6">
                {/* Embed Microsoft Booking if it's an embed URL */}
                {bookingUrl.includes('microsoftbookings') || bookingUrl.includes('outlook.office') ? (
                  <div className="border rounded-lg overflow-hidden bg-white">
                    <iframe
                      src={bookingUrl.includes('?') ? bookingUrl : `${bookingUrl}?ismsaljsauthenabled`}
                      width="100%"
                      height="700"
                      scrolling="yes"
                      style={{ border: 0 }}
                      title="Microsoft Booking - حجز الجلسات التدريبية"
                      allow="clipboard-write"
                    />
                  </div>
                ) : (
                  <div className="text-center py-8 space-y-4">
                    <div className="p-4 rounded-full bg-primary/10 w-fit mx-auto">
                      <MessageSquare className="h-12 w-12 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold mb-2">جاهز للحجز؟</h3>
                      <p className="text-muted-foreground max-w-md mx-auto mb-6">
                        انقر على الزر أدناه للانتقال إلى صفحة الحجز واختيار الموعد المناسب
                      </p>
                    </div>
                    <Button size="lg" onClick={handleBookingClick}>
                      <ExternalLink className="ml-2 h-5 w-5" />
                      احجز موعدك
                    </Button>
                    {hasClicked && (
                      <div className="flex items-center justify-center gap-2 text-green-600 mt-4">
                        <CheckCircle className="h-5 w-5" />
                        <span>تم تسجيل طلبك</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <Clock className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-xl font-semibold mb-2">الخدمة غير متاحة حالياً</h3>
                <p className="text-muted-foreground">
                  يرجى التواصل مع المشرف لتفعيل خدمة الحجز
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Process Steps */}
        <Card>
          <CardHeader>
            <CardTitle>كيف تعمل الخدمة؟</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="text-center p-4">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-3 font-bold">
                  1
                </div>
                <h4 className="font-semibold mb-1">احجز موعدك</h4>
                <p className="text-sm text-muted-foreground">
                  اختر الوقت المناسب من المواعيد المتاحة
                </p>
              </div>
              <div className="text-center p-4">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-3 font-bold">
                  2
                </div>
                <h4 className="font-semibold mb-1">استعد للمتابعة</h4>
                <p className="text-sm text-muted-foreground">
                  راجع ملفك الشخصي وجهز أسئلتك
                </p>
              </div>
              <div className="text-center p-4">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-3 font-bold">
                  3
                </div>
                <h4 className="font-semibold mb-1">أجرِ المتابعة</h4>
                <p className="text-sm text-muted-foreground">
                  قابل المستشار واستفد من التجربة
                </p>
              </div>
              <div className="text-center p-4">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-3 font-bold">
                  4
                </div>
                <h4 className="font-semibold mb-1">احصل على التقييم</h4>
                <p className="text-sm text-muted-foreground">
                  تلقَّ ملاحظات ونصائح لتحسين أدائك
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </MemberLayout>
  );
}
