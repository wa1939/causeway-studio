import { Check, Scroll, User, Layers, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useMember } from '@/hooks/useMembers';

export type OnboardingStep = 'welcome' | 'terms' | 'profile' | 'tracks';

interface OnboardingStepperProps {
  currentStep: OnboardingStep;
}

const steps = [
  { id: 'welcome' as const, label: 'الترحيب', icon: Sparkles },
  { id: 'terms' as const, label: 'شروط العضوية', icon: Scroll },
  { id: 'profile' as const, label: 'الملف الشخصي', icon: User },
  { id: 'tracks' as const, label: 'المسارات', icon: Layers },
];

export function OnboardingStepper({ currentStep }: OnboardingStepperProps) {
  const { memberId } = useAuth();
  const { data: member } = useMember(memberId);

  // Determine completed steps based on member status
  const getStepStatus = (stepId: OnboardingStep) => {
    const status = member?.status;
    const termsDone = !!(member as any)?.terms_acceptance;
    const tracksDone = ((member as any)?.track_preferences || []).length > 0;
    const profilePercent = member?.profile_completion_percent || 0;
    const profileDone = profilePercent >= 60 || ['profile_complete', 'active', 'completed'].includes(status || '');

    switch (stepId) {
      case 'welcome':
        return status !== 'invited'; // Completed after registration
      case 'terms':
        return termsDone;
      case 'profile':
        return profileDone;
      case 'tracks':
        return tracksDone;
      default:
        return false;
    }
  };

  const currentStepIndex = steps.findIndex(s => s.id === currentStep);

  return (
    <div className="w-full bg-card border-b">
      <div className="container py-4">
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          {steps.map((step, index) => {
            const isCompleted = getStepStatus(step.id);
            const isCurrent = step.id === currentStep;
            const isPast = index < currentStepIndex;
            const Icon = step.icon;

            return (
              <div key={step.id} className="flex items-center flex-1">
                {/* Step Circle */}
                <div className="flex flex-col items-center">
                  <div
                    className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all',
                      isCompleted && !isCurrent
                        ? 'bg-success border-success text-success-foreground'
                        : isCurrent
                          ? 'bg-accent border-accent text-accent-foreground'
                          : 'bg-muted border-muted-foreground/30 text-muted-foreground'
                    )}
                  >
                    {isCompleted && !isCurrent ? (
                      <Check className="h-5 w-5" />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                  </div>
                  <span
                    className={cn(
                      'text-xs mt-1.5 font-medium text-center whitespace-nowrap',
                      isCurrent ? 'text-accent' : isCompleted ? 'text-success' : 'text-muted-foreground'
                    )}
                  >
                    {step.label}
                  </span>
                </div>

                {/* Connector Line */}
                {index < steps.length - 1 && (
                  <div className="flex-1 mx-2">
                    <div
                      className={cn(
                        'h-0.5 w-full transition-colors',
                        isPast || isCompleted ? 'bg-success' : 'bg-muted-foreground/30'
                      )}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
