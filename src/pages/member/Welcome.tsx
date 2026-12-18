import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { TRACK_LABELS, type TrackType } from '@/types/auth';
import { OnboardingStepper } from '@/components/onboarding/OnboardingStepper';
import {
  Scroll,
  User,
  Layers,
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  Target,
  Users,
  Briefcase,
  GraduationCap
} from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandMark';
import { brand } from '@/config/brand';

export default function WelcomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const steps = [
    {
      number: 1,
      title: 'قبول شروط العضوية',
      description: 'قراءة شروط المشاركة والموافقة عليها',
      icon: Scroll,
    },
    {
      number: 2,
      title: 'تحديث ملفك الشخصي',
      description: 'أضف معلوماتك ومهاراتك وأي مرفق يعرّف بك',
      icon: User,
    },
    {
      number: 3,
      title: 'اختيار مساراتك',
      description: 'اختر المسارات التي تناسب اهتمامك ووقتك',
      icon: Layers,
    },
  ];

  const benefits = [
    { icon: Target, title: 'خطوة تالية دائمًا', description: 'ستة مسارات: مشاريع، تعلّم، إرشاد، ورش، تحديات، ومهام مفتوحة' },
    { icon: Users, title: 'دعم متكامل', description: 'منسّق يتابع تقدمك ويجد لك يدًا عند الحاجة' },
    { icon: Briefcase, title: 'مهام ومراجعات', description: 'مهام منشورة من مسؤولي المهام ومراجعة لكل تسليم' },
    { icon: GraduationCap, title: 'تعلّم مستمر', description: 'ورش وجلسات ودوائر تعلّم على مدار البرنامج' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Header */}
      <header className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container flex h-16 items-center justify-between">
          <BrandMark variant="full" showText />
          <div className="text-sm text-muted-foreground">
            {user?.email}
          </div>
        </div>
      </header>

      {/* Onboarding Stepper */}
      <OnboardingStepper currentStep="welcome" />

      <main className="container py-8 md:py-12">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-accent/10 text-accent px-4 py-2 rounded-full mb-6">
            <Sparkles className="h-4 w-4" />
            <span className="text-sm font-medium">مرحباً بك في البرنامج</span>
          </div>

          <h1 className="text-4xl md:text-5xl font-bold mb-4">
            خطوتك التالية واضحة من هنا
          </h1>

          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            مساحة "{brand.name}" تجمع مسارات البرنامج ومهامه وجلساته في مكان واحد، وتمنحك دائمًا خطوة تالية واضحة
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="grid gap-4 md:grid-cols-4 mb-12">
          {benefits.map((benefit, index) => (
            <Card key={index} className="text-center border-0 bg-card/50 backdrop-blur-sm">
              <CardContent className="pt-6">
                <div className="mx-auto w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mb-3">
                  <benefit.icon className="h-6 w-6 text-accent" />
                </div>
                <h3 className="font-semibold mb-1">{benefit.title}</h3>
                <p className="text-sm text-muted-foreground">{benefit.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Steps Section */}
        <Card className="mb-8">
          <CardHeader className="text-center border-b">
            <CardTitle className="text-2xl">خطوات البداية</CardTitle>
            <CardDescription>
              أكمل هذه الخطوات للانضمام الكامل للبرنامج
            </CardDescription>
          </CardHeader>
          <CardContent className="py-8">
            <div className="grid gap-6 md:grid-cols-3">
              {steps.map((step, index) => (
                <div
                  key={step.number}
                  className="relative flex flex-col items-center text-center"
                >
                  {/* Connector line for desktop */}
                  {index < steps.length - 1 && (
                    <div className="hidden md:block absolute top-8 left-0 w-full h-0.5 bg-border -translate-x-1/2" />
                  )}

                  {/* Step circle */}
                  <div className="relative z-10 w-16 h-16 rounded-full bg-accent/10 border-2 border-accent flex items-center justify-center mb-4">
                    <step.icon className="h-7 w-7 text-accent" />
                  </div>

                  {/* Step badge */}
                  <Badge variant="secondary" className="mb-2">
                    الخطوة {step.number}
                  </Badge>

                  {/* Step content */}
                  <h3 className="font-semibold text-lg mb-1">{step.title}</h3>
                  <p className="text-sm text-muted-foreground max-w-[200px]">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
          <CardFooter className="border-t bg-muted/30 justify-center py-6">
            <Button
              size="lg"
              onClick={() => navigate('/member/terms')}
              className="gap-2"
            >
              ابدأ الآن
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </CardFooter>
        </Card>

        {/* What to Expect */}
        <Card className="bg-accent/5 border-accent/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-accent" />
              ماذا تتوقع من البرنامج؟
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <h4 className="font-medium">المسارات المتاحة:</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {(Object.keys(TRACK_LABELS) as TrackType[]).map((key) => (
                    <li key={key} className="flex items-center gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                      {TRACK_LABELS[key].ar}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-3">
                <h4 className="font-medium">التزاماتك:</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                    تحقيق معدل إنتاجية أسبوعي (40 ساعة)
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                    التجاوب مع فريق البرنامج
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                    حضور الجلسات المجدولة
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                    تحديث ملفك باستمرار
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                    المشاركة الفعالة في منصة المهام
                  </li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="border-t bg-card py-4 mt-12">
        <div className="container text-center text-sm text-muted-foreground">
          <p>{brand.footer.copyright} - جميع الحقوق محفوظة</p>
        </div>
      </footer>
    </div>
  );
}
