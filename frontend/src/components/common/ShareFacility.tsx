import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Share2, Copy, Check, MessageCircle, Mail, X, Link2, Printer } from 'lucide-react';
import { Facility } from '../../types/facility';

interface ShareFacilityProps {
  facility: Facility;
  onClose?: () => void;
}

export default function ShareFacility({ facility, onClose }: ShareFacilityProps) {
  const [copied, setCopied] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const facilityUrl = `${window.location.origin}/facility/${facility.id}`;
  
  const shareText = `${facility.name}
📍 ${facility.location.formatted_address || facility.location.city || ''}
📞 ${facility.phone || 'No phone listed'}
🗺️ ${facilityUrl}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(facilityUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = facilityUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCopyDetails = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      console.error('Failed to copy');
    }
  };

  const handleWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank');
  };

  const handleEmail = () => {
    const subject = `Health service: ${facility.name}`;
    const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(shareText)}`;
    window.location.href = url;
  };

  const handlePrint = () => {
    // Facility data comes from crowd-sourced/third-party sources: escape it
    // before writing into a same-origin window, or a crafted name becomes XSS.
    const esc = (value: string) =>
      value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${esc(facility.name)} - CareLocator UK</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto; }
          h1 { color: #0E7C6B; margin-bottom: 5px; }
          .type { color: #666; margin-bottom: 20px; }
          .section { margin-bottom: 15px; }
          .label { font-weight: bold; color: #333; }
          .value { color: #666; }
          .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #999; }
        </style>
      </head>
      <body>
        <h1>${esc(facility.name)}</h1>
        <p class="type">${esc(facility.type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()))}</p>
        
        <div class="section">
          <span class="label">Address:</span>
          <span class="value">${esc(facility.location.formatted_address || facility.location.city || 'Not available')}</span>
        </div>
        
        <div class="section">
          <span class="label">Phone:</span>
          <span class="value">${esc(facility.phone || 'Not available')}</span>
        </div>
        
        <div class="section">
          <span class="label">Distance:</span>
          <span class="value">${facility.distance_miles != null ? `${facility.distance_miles.toFixed(1)} miles` : 'Not available'}</span>
        </div>
        
        ${facility.key_services ? `
        <div class="section">
          <span class="label">Services:</span>
          <span class="value">${esc(facility.key_services.join(', '))}</span>
        </div>
        ` : ''}
        
        <div class="footer">
          Printed from CareLocator UK - ${new Date().toLocaleDateString('en-GB')}
          <br>Find more care services at ${esc(window.location.origin)}
        </div>
      </body>
      </html>
    `;
    
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: facility.name,
          text: `Check out ${facility.name} - ${facility.location.formatted_address || ''}`,
          url: facilityUrl,
        });
      } catch (err) {
        // User cancelled or share failed
        console.log('Share cancelled');
      }
    } else {
      setIsOpen(true);
    }
  };

  const shareOptions = [
    { icon: Copy, label: 'Copy Link', action: handleCopyLink, color: 'bg-slate-100 hover:bg-slate-200 text-slate-700' },
    { icon: MessageCircle, label: 'WhatsApp', action: handleWhatsApp, color: 'bg-green-100 hover:bg-green-200 text-green-700' },
    { icon: Mail, label: 'Email', action: handleEmail, color: 'bg-blue-100 hover:bg-blue-200 text-blue-700' },
    { icon: Printer, label: 'Print', action: handlePrint, color: 'bg-purple-100 hover:bg-purple-200 text-purple-700' },
  ];

  // Inline share button
  if (!isOpen && !onClose) {
    return (
      <button
        onClick={handleNativeShare}
        className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
        aria-label="Share facility"
      >
        <Share2 className="w-5 h-5 text-slate-500" />
      </button>
    );
  }

  return (
    <AnimatePresence>
      {(isOpen || onClose) && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => onClose ? onClose() : setIsOpen(false)}
            className="fixed inset-0 bg-black/50 z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-x-4 bottom-4 sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 
                     sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-md z-50"
          >
            <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Share2 className="w-5 h-5 text-brand" />
                  <h2 className="font-semibold text-slate-800">Share Facility</h2>
                </div>
                <button
                  onClick={() => onClose ? onClose() : setIsOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              {/* Facility Preview */}
              <div className="px-6 py-4 bg-slate-50">
                <h3 className="font-medium text-slate-800">{facility.name}</h3>
                <p className="text-sm text-slate-500 mt-1">
                  {facility.location.formatted_address || facility.location.city}
                </p>
              </div>

              {/* Share Options */}
              <div className="p-4 grid grid-cols-2 gap-3">
                {shareOptions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.label}
                      onClick={option.action}
                      className={`${option.color} flex items-center justify-center gap-2 py-3 rounded-xl font-medium transition-colors`}
                    >
                      {option.label === 'Copy Link' && copied ? (
                        <Check className="w-5 h-5" />
                      ) : (
                        <Icon className="w-5 h-5" />
                      )}
                      <span>{option.label === 'Copy Link' && copied ? 'Copied!' : option.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Copy Full Details */}
              <div className="px-4 pb-4">
                <button
                  onClick={handleCopyDetails}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-slate-100 hover:bg-slate-200 
                           rounded-xl font-medium text-slate-700 transition-colors"
                >
                  <Link2 className="w-5 h-5" />
                  <span>Copy All Details</span>
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
