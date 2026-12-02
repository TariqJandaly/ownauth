import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export interface AuthCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Shown under the form: errors, notices, status. */
  notice?: ReactNode;
}

export function AuthCard({ title, description, children, footer, notice }: AuthCardProps) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {notice}
        {children}
      </CardContent>
      {footer ? <CardFooter className="justify-center text-sm">{footer}</CardFooter> : null}
    </Card>
  );
}
