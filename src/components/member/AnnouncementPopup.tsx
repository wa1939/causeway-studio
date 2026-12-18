import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Megaphone } from 'lucide-react';

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return hash.toString(36);
}

export function AnnouncementPopup() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [link, setLink] = useState('');

  useEffect(() => {
    async function fetchPopup() {
      const { data } = await supabase
        .from('app_settings')
        .select('setting_key, setting_value')
        .in('setting_key', ['popup_enabled', 'popup_title', 'popup_content', 'popup_link']);

      if (!data) return;

      const map = Object.fromEntries(data.map((r) => [r.setting_key, r.setting_value]));
      const enabled = map['popup_enabled'] === 'true';
      const popupTitle = map['popup_title'] || '';
      const popupContent = map['popup_content'] || '';

      if (!enabled || (!popupTitle && !popupContent)) return;

      const contentHash = hashString(popupTitle + popupContent);
      const storageKey = `popup_dismissed_${contentHash}`;

      if (localStorage.getItem(storageKey)) return;

      setTitle(popupTitle);
      setContent(popupContent);
      setLink(map['popup_link'] || '');
      setOpen(true);

      // Increment view counter
      supabase.rpc('increment_popup_views').then();
    }

    fetchPopup();
  }, []);

  const handleDismiss = () => {
    const contentHash = hashString(title + content);
    localStorage.setItem(`popup_dismissed_${contentHash}`, 'true');
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleDismiss()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" />
            <DialogTitle>{title}</DialogTitle>
          </div>
          <DialogDescription className="whitespace-pre-wrap pt-2 text-right text-sm leading-relaxed">
            {content}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between pt-2">
          {link ? (
            <a href={link} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" type="button">فتح الرابط</Button>
            </a>
          ) : <span />}
          <Button onClick={handleDismiss}>حسناً</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
