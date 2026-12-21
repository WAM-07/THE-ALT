import { redirect } from "next/navigation";

/** /project/team on its own: the team is a section of the project page. */
export default function TeamIndex() {
  redirect("/project#team");
}
