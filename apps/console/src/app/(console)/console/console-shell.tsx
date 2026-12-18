"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@hacado/ui/breadcrumb";
import {
  BreadcrumbsContext,
  BreadcrumbsProvider,
} from "@hacado/ui/breadcrumbs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Separator } from "@hacado/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@hacado/ui/sidebar";
import { ChevronDownIcon, ContactRound, FileJson2, LogOut } from "lucide-react";
import Link from "next/link";
import { Fragment, useContext, type ReactNode } from "react";

function HeaderBreadcrumbs() {
  const { breadcrumbs } = useContext(BreadcrumbsContext);
  if (!breadcrumbs?.length) return null;

  return (
    <Breadcrumb className="min-w-0 flex-1 overflow-hidden">
      <BreadcrumbList className="text-sm @container/breadcrumbs flex-nowrap">
        {breadcrumbs.map((item, index) => {
          if ("subItems" in item) {
            return (
              <DropdownMenu key={`${item.title}-${index}`}>
                <DropdownMenuTrigger
                  className="flex min-w-0 max-w-full items-center gap-1"
                  title={item.title}
                >
                  <span className="truncate">{item.title}</span>
                  <ChevronDownIcon className="size-4 shrink-0" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {item.subItems.map((subItem) => (
                    <DropdownMenuItem key={subItem.link} asChild>
                      <Link href={subItem.link}>{subItem.title}</Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            );
          }

          const last = index === breadcrumbs.length - 1;
          return (
            <Fragment key={`${item.link}-${index}`}>
              {last ? (
                <BreadcrumbPage className="grid min-w-0 pr-1">
                  {item.mobileTitle ? (
                    <>
                      <span className="truncate md:hidden">
                        {item.mobileTitle}
                      </span>
                      <span className="hidden truncate md:inline">
                        {item.title}
                      </span>
                    </>
                  ) : (
                    <span className="truncate">{item.title}</span>
                  )}
                </BreadcrumbPage>
              ) : (
                <>
                  <BreadcrumbItem className="hidden max-w-[40%] @xs/breadcrumbs:block">
                    <BreadcrumbLink asChild>
                      <Link href={item.link} className="block truncate">
                        {item.title}
                      </Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator className="hidden shrink-0 @xs/breadcrumbs:block" />
                </>
              )}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

export function ConsoleShell({
  base,
  children,
}: {
  base: string;
  children: ReactNode;
}) {
  return (
    <BreadcrumbsProvider>
      <SidebarProvider cookieName="console:sidebar">
        <Sidebar collapsible="icon">
          <SidebarHeader className="px-3 py-4">
            <Link
              href={base || "/"}
              className="flex items-center gap-2.5 overflow-hidden"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/20">
                <svg
                  className="size-6"
                  viewBox="0 0 256 256"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M 80 28 L 176 28 A 52 52 0 0 1 228 80 L 228 150 A 78 78 0 0 0 150 228 L 80 228 A 52 52 0 0 1 28 176 L 28 80 A 52 52 0 0 1 80 28 Z"
                  />
                </svg>
              </span>
              <span className="group-data-[collapsible=icon]:hidden">
                <span className="block font-semibold text-base leading-tight tracking-tight">
                  hacado
                </span>
                <span className="block text-xs tracking-tight text-muted-foreground">
                  Internal console
                </span>
              </span>
            </Link>
          </SidebarHeader>
          <SidebarContent className="gap-1 px-2">
            <SidebarGroup className="py-1">
              <SidebarGroupLabel className="px-2 text-[13px] font-medium uppercase tracking-[0.12em] text-muted-foreground/70">
                Workspace
              </SidebarGroupLabel>
              <SidebarMenu className="gap-1">
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive
                    tooltip="Prospects"
                    className="rounded-lg text-[17px] text-sidebar-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
                  >
                    <Link href={`${base}/prospects`}>
                      <ContactRound className="size-4 stroke-[1.5] text-primary/80" />
                      <span className="flex min-w-0 flex-1 items-center gap-1 text-sm">
                        Prospects
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="px-2 pb-3">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="OpenAPI schema">
                  <a
                    href={`${base}/api/openapi.json`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <FileJson2 />
                    <span className="text-sm">OpenAPI schema</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Sign out"
                  onClick={async () => {
                    await fetch(`${base}/api/auth/sign-out`, {
                      method: "POST",
                    });

                    window.location.assign(`${base}/sign-in`);
                  }}
                >
                  <LogOut />
                  <span className="text-sm">Sign out</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
          <SidebarRail />
        </Sidebar>
        <SidebarInset asDiv className="min-w-0 bg-background">
          <header className="sticky inset-x-0 top-0 z-10 w-full border-b border-border/70 bg-background/80 backdrop-blur-sm">
            <nav className="flex items-center gap-2 px-4 py-2.5 lg:px-8">
              <SidebarTrigger
                aria-label="Toggle sidebar"
                className="-ml-2 h-7 w-7 shrink-0 rounded-full border border-border/60 bg-background"
                iconSize={14}
              />
              <Separator orientation="vertical" className="mr-2 h-4" />
              <HeaderBreadcrumbs />
            </nav>
          </header>
          <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </BreadcrumbsProvider>
  );
}
