import React from 'react';

export function TelegramIcon(props) {
    return (
        <svg viewBox="0 0 24 24" fill="none" {...props}>
            <path
                d="M20.6 4.4 3.9 10.8c-.9.35-.88 1.63.03 1.95l4.1 1.44 1.6 4.9c.26.8 1.29.99 1.82.33l2.2-2.75 4.15 3.05c.63.46 1.53.12 1.7-.65l2.6-12.5c.19-.9-.68-1.62-1.5-1.17Z"
                fill="currentColor"
            />
            <path d="m8.03 14.19 9.1-6.3-6.6 7.35" stroke="var(--bg-elevated)" strokeWidth="1.1" strokeLinejoin="round"/>
        </svg>
    );
}

export function VkIcon(props) {
    return (
        <svg viewBox="0 0 24 24" fill="none" {...props}>
            <path
                d="M12.7 17.2c-5.05 0-8.2-3.55-8.32-9.45h2.55c.08 4.34 2.06 6.2 3.57 6.58V7.75h2.42v3.62c1.46-.16 2.98-1.87 3.5-3.62h2.38c-.4 2.15-2.05 3.86-3.22 4.56 1.17.57 3.05 2.06 3.77 4.89h-2.62c-.56-1.78-1.95-3.16-3.81-3.35v3.35h-.22Z"
                fill="currentColor"
            />
        </svg>
    );
}

export function MailIcon(props) {
    return (
        <svg viewBox="0 0 24 24" fill="none" {...props}>
            <rect x="3" y="5.5" width="18" height="13" rx="3" stroke="currentColor" strokeWidth="1.7"/>
            <path d="m4.6 8.4 6.3 4.3c.67.46 1.53.46 2.2 0l6.3-4.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/>
        </svg>
    );
}

export function PhoneIcon(props) {
    return (
        <svg viewBox="0 0 24 24" fill="none" {...props}>
            <path
                d="M8.2 4.3c.5-.35 1.2-.2 1.5.33l1.35 2.4c.26.47.16 1.06-.25 1.4l-1.1.92a10.4 10.4 0 0 0 4.95 4.95l.92-1.1c.34-.41.93-.51 1.4-.25l2.4 1.35c.53.3.68 1 .33 1.5l-1.05 1.5a2.6 2.6 0 0 1-2.9.98C11.6 16.9 7.1 12.4 5.72 7.25a2.6 2.6 0 0 1 .98-2.9l1.5-1.05Z"
                fill="currentColor"
            />
        </svg>
    );
}

export function WhatsAppIcon(props) {
    return (
        <svg viewBox="0 0 24 24" fill="none" {...props}>
            <path
                d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"
                fill="currentColor"
            />
        </svg>
    );
}

export const CHANNEL_ICONS = {
    chat: ChatIcon,
    telegram: TelegramIcon,
    vk: VkIcon,
    email: MailIcon,
    whatsapp: WhatsAppIcon,
    phone: PhoneIcon
};

function ChatIcon(props) {
    return <svg viewBox="0 0 24 24" fill="none" {...props}><path d="M20 11.5a8 8 0 0 1-8 8H5l-3 2v-9A9 9 0 0 1 11 3h1a8 8 0 0 1 8 8.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M7 10h8M7 14h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>;
}
