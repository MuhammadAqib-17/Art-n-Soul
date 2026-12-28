import { Bell, BookOpenText, Boxes, Brush, ChartColumn, CircleUserRound, Frame, House, Images, Inbox, LayoutDashboard, Library, type LucideIcon, Mail, MessageCircle, MonitorSmartphone, Percent, ScrollText, Settings, ShieldCheck, ShoppingBag, Tags, TicketPercent, Truck, Users, GalleryHorizontalEnd, FolderOpen } from "lucide-react";

export type BadgeKey = "orders" | "requests" | "enquiries";
export type NavItem = { href: string; label: string; Icon: LucideIcon; badge?: BadgeKey; admin?: boolean };
/** `admin` hides a link from staff. The page and every action check the role again on the server. */
export const navGroups: { title: string; items: NavItem[] }[] = [
  { title: "Every day", items: [
    { href: "/admin", label: "Overview", Icon: LayoutDashboard },
    { href: "/admin/orders", label: "Orders", Icon: ShoppingBag, badge: "orders" },
    { href: "/admin/requests", label: "Custom requests", Icon: Brush, badge: "requests" },
    { href: "/admin/enquiries", label: "Enquiries", Icon: Inbox, badge: "enquiries" },
    { href: "/admin/customers", label: "Customers", Icon: Users },
    { href: "/admin/notifications", label: "Notifications", Icon: Bell },
  ] },
  { title: "Catalogue", items: [
    { href: "/admin/artworks", label: "Artworks", Icon: Frame },
    { href: "/admin/inventory", label: "Inventory", Icon: Boxes },
    { href: "/admin/categories", label: "Categories", Icon: Tags, admin: true },
    { href: "/admin/collections", label: "Collections", Icon: Library, admin: true },
  ] },
  { title: "Offers", items: [
    { href: "/admin/discounts", label: "Discounts", Icon: Percent, admin: true },
    { href: "/admin/coupons", label: "Coupons", Icon: TicketPercent, admin: true },
    { href: "/admin/banners", label: "Banners", Icon: GalleryHorizontalEnd, admin: true },
  ] },
  { title: "Website", items: [
    { href: "/admin/homepage", label: "Homepage", Icon: House, admin: true },
    { href: "/admin/gallery", label: "Studio photos", Icon: Images, admin: true },
    { href: "/admin/faqs", label: "Questions", Icon: BookOpenText, admin: true },
    { href: "/admin/media", label: "Media library", Icon: FolderOpen, admin: true },
    { href: "/admin/delivery", label: "Delivery", Icon: Truck, admin: true },
    { href: "/admin/templates", label: "WhatsApp messages", Icon: MessageCircle, admin: true },
    { href: "/admin/settings", label: "Settings", Icon: Settings, admin: true },
  ] },
  { title: "Store", items: [
    { href: "/admin/reports", label: "Reports", Icon: ChartColumn, admin: true },
    { href: "/admin/logs", label: "Email and push logs", Icon: Mail, admin: true },
    { href: "/admin/activity", label: "Activity", Icon: ScrollText, admin: true },
    { href: "/admin/users", label: "Team", Icon: ShieldCheck, admin: true },
    { href: "/admin/app", label: "Install and alerts", Icon: MonitorSmartphone },
    { href: "/admin/profile", label: "My profile", Icon: CircleUserRound },
  ] },
];
export const isCurrent = (pathname: string, href: string) => (href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
