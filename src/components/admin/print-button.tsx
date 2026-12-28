"use client";

import { Printer } from "lucide-react";
import { Button } from "../ui/button";

export const PrintButton = () => <div className="mb-8 flex justify-end print:hidden"><Button size="sm" onClick={() => print()}><Printer className="size-4" aria-hidden />Print or save as PDF</Button></div>;
