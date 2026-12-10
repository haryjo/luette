import { redirect } from "next/navigation";

/** Old links pointed to /chat: the chat now lives on the home page. */
export default function ChatPage() {
  redirect("/");
}
