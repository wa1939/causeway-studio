import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Mail, Lock, AlertCircle, CheckCircle } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandMark';
import { brand } from '@/config/brand';
import { useAuth } from '@/contexts/AuthContext';

interface InvitationData {
  id: string;
  member_id: string;
  status: string;
  expires_at: string | null;
  member_email: string;
  member_name_ar: string;
}

export default function Register() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [invitation, setInvitation] = useState<InvitationData | null>(null);
  const [isValidating, setIsValidating] = useState(true);
  const [isValid, setIsValid] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();
  const { signInWithSso } = useAuth();
  // SSO-only deployments: the invite link still validates and marks the invitation, but the
  // member enters through the identity provider; the record is linked by email on sign-in.
  const ssoOnly = !!brand.sso.provider && brand.sso.only;

  useEffect(() => {
    if (!token) {
      setIsValidating(false);
      setErrorMessage('رابط الدعوة غير صحيح أو مفقود');
      return;
    }

    validateToken();
  }, [token]);

  const validateToken = async () => {
    try {
      // Use secure RPC function to validate token (no public SELECT on invitations)
      const { data, error } = await supabase.rpc('get_invitation_by_token', {
        _token: token,
      });

      if (error) {
        console.error('Invitation lookup error:', error);
        setErrorMessage('رابط الدعوة غير صحيح');
        setIsValid(false);
        setIsValidating(false);
        return;
      }

      if (!data || data.length === 0) {
        setErrorMessage('رابط الدعوة غير صحيح');
        setIsValid(false);
        setIsValidating(false);
        return;
      }

      const invitationData = data[0];

      // Check if already joined
      if (invitationData.status === 'joined') {
        setErrorMessage('تم التسجيل بهذا الرابط مسبقاً');
        setIsValid(false);
        setIsValidating(false);
        return;
      }

      // Check if expired
      if (invitationData.expires_at && new Date(invitationData.expires_at) < new Date()) {
        setErrorMessage('انتهت صلاحية رابط الدعوة');
        setIsValid(false);
        setIsValidating(false);
        return;
      }

      setInvitation(invitationData);
      setIsValid(true);

      // Mark invitation as opened (admin update via edge function or service role)
      // Note: This may fail due to RLS, but that's okay - it's non-critical
      try {
        await supabase
          .from('invitations')
          .update({ status: 'opened', opened_at: new Date().toISOString() })
          .eq('id', invitationData.id);
      } catch (updateError) {
        console.warn('Could not mark invitation as opened:', updateError);
      }

    } catch (error) {
      console.error('Error validating token:', error);
      setErrorMessage('حدث خطأ أثناء التحقق من الدعوة');
      setIsValid(false);
    } finally {
      setIsValidating(false);
    }
  };

  const handleSso = async () => {
    setIsLoading(true);
    const { error } = await signInWithSso();
    if (error) {
      toast({ variant: 'destructive', title: 'فشل تسجيل الدخول الموحد', description: error.message });
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast({
        variant: 'destructive',
        title: 'خطأ',
        description: 'كلمتا المرور غير متطابقتين',
      });
      return;
    }

    if (password.length < 6) {
      toast({
        variant: 'destructive',
        title: 'خطأ',
        description: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل',
      });
      return;
    }

    if (!invitation?.member_email) {
      toast({
        variant: 'destructive',
        title: 'خطأ',
        description: 'بيانات الدعوة غير مكتملة',
      });
      return;
    }

    setIsLoading(true);

    try {
      // Create user account
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: invitation.member_email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });

      if (authError) {
        throw authError;
      }

      if (!authData.user) {
        throw new Error('Failed to create user');
      }

      // Update member with user_id (authenticated user can update via RLS)
      const { error: memberError } = await supabase
        .from('members')
        .update({
          user_id: authData.user.id,
          status: 'joined',
        })
        .eq('id', invitation.member_id);

      if (memberError) {
        console.error('Error updating member:', memberError);
      }

      // Update invitation status
      await supabase
        .from('invitations')
        .update({
          status: 'joined',
          joined_at: new Date().toISOString(),
        })
        .eq('id', invitation.id);

      // Create member role
      await supabase
        .from('user_roles')
        .insert({
          user_id: authData.user.id,
          role: 'member',
        });

      toast({
        title: 'تم التسجيل بنجاح!',
        description: 'سيتم تحويلك إلى صفحة شروط العضوية',
      });

      // Navigate to terms page for new members (first step of onboarding)
      setTimeout(() => {
        navigate('/member/terms');
      }, 1000);

    } catch (error: any) {
      console.error('Registration error:', error);
      toast({
        variant: 'destructive',
        title: 'فشل التسجيل',
        description: error.message || 'حدث خطأ أثناء التسجيل',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Loading state
  if (isValidating) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-bl from-primary/5 via-background to-accent/5">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="text-muted-foreground">جاري التحقق من رابط الدعوة...</p>
        </div>
      </div>
    );
  }

  // Invalid token state
  if (!isValid) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-bl from-primary/5 via-background to-accent/5 p-4">
        <Card className="w-full max-w-md border-destructive/20">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
              <AlertCircle className="h-8 w-8 text-destructive" />
            </div>
            <CardTitle className="text-2xl">رابط غير صالح</CardTitle>
            <CardDescription>{errorMessage}</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button onClick={() => navigate('/login')} variant="outline">
              العودة لتسجيل الدخول
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Valid token - show registration form
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-bl from-primary/5 via-background to-accent/5 p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 text-center">
          <BrandMark className="mx-auto mb-4" variant="mark" />
          <h1 className="text-3xl font-bold text-primary">{brand.name}</h1>
          <p className="text-muted-foreground">{brand.tagline.ar}</p>
        </div>

        <Card className="border-none shadow-xl">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
              <CheckCircle className="h-8 w-8 text-success" />
            </div>
            <CardTitle className="text-2xl">مرحباً بك!</CardTitle>
            <CardDescription>
              {invitation?.member_name_ar}
              <br />
              {ssoOnly ? 'سجّل الدخول عبر الدخول الموحد لربط حسابك والبدء' : 'قم بإنشاء كلمة المرور للوصول إلى حسابك'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {ssoOnly ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">البريد الإلكتروني</Label>
                <Input id="email" type="email" value={invitation?.member_email || ''} className="bg-muted" disabled dir="ltr" />
              </div>
              <Button type="button" className="w-full" onClick={handleSso} disabled={isLoading}>
                {isLoading ? (<><Loader2 className="ml-2 h-4 w-4 animate-spin" />جاري التحويل...</>) : (brand.sso.label)}
              </Button>
            </div>
            ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">البريد الإلكتروني</Label>
                <div className="relative">
                  <Mail className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    value={invitation?.member_email || ''}
                    className="pr-10 bg-muted"
                    disabled
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">كلمة المرور</Label>
                <div className="relative">
                  <Lock className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="أدخل كلمة مرور قوية"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                    required
                    minLength={6}
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">تأكيد كلمة المرور</Label>
                <div className="relative">
                  <Lock className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="أعد إدخال كلمة المرور"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pr-10"
                    required
                    dir="ltr"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    جاري التسجيل...
                  </>
                ) : (
                  'إنشاء الحساب'
                )}
              </Button>
            </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
