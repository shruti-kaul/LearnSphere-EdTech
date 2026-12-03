
import StudentSidebar from "./StudentSidebar";

export default function StudentLayout({ children }) {
  return (
    <div className="student-layout">
      <StudentSidebar />
      <main className="student-main-content">
        {children}
      </main>
    </div>
  );
}
