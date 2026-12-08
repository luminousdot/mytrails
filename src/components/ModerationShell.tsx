import { Suspense } from "react";
import { Column, Row, Sidebar, SidebarContent, SidebarProvider, SidebarTrigger } from "@once-ui-system/core";
import { TopBar } from "./TopBar";
import { ModerationNav } from "./ModerationNav";

export function ModerationShell({ children, toolbar }: { children: React.ReactNode; toolbar?: React.ReactNode }) {
  return <><TopBar/><SidebarProvider defaultWidth={224}>
    <Row fillWidth flex={1}>
      <Sidebar collapsible="offcanvas" background="surface">
        <SidebarContent padding="12"><Suspense><ModerationNav/></Suspense></SidebarContent>
      </Sidebar>
      <Column as="main" id="main" flex={1} minWidth="0" padding="24" gap="20" s={{padding:"16"}}>
        <Row gap="8" vertical="center" wrap><SidebarTrigger/>{toolbar}</Row>{children}
      </Column>
    </Row>
  </SidebarProvider></>;
}
