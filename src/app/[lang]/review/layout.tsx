import { Suspense } from "react";
import { Column, Row, Sidebar, SidebarContent, SidebarProvider, SidebarTrigger } from "@once-ui-system/core";
import { TopBar } from "../../../components/TopBar";
import { ModerationNav } from "../../../components/ModerationNav";

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return <><TopBar/><SidebarProvider defaultWidth={224}>
    <Row fillWidth flex={1}>
      <Sidebar collapsible="offcanvas" background="surface">
        <SidebarContent padding="12"><Suspense><ModerationNav/></Suspense></SidebarContent>
      </Sidebar>
      <Column as="main" id="main" flex={1} minWidth="0" padding="24" gap="20" s={{padding:"12"}}>
        <Row><SidebarTrigger/></Row>{children}
      </Column>
    </Row>
  </SidebarProvider></>;
}
