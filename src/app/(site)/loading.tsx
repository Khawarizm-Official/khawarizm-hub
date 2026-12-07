/** Shown while a page of the site is being prepared (route changes): the same grid, as shimmering shapes. */
export default function Loading() {
  return (
    <main id="main" className="container section" aria-busy="true" role="status">
      <span className="visually-hidden">جاري التحميل</span>
      <div className="skeleton" style={{ height: 44, width: '45%', marginBottom: 14 }} />
      <div className="skeleton" style={{ height: 22, width: '65%', marginBottom: 36 }} />
      <div className="grid grid--3">
        {Array.from({ length: 6 }, (_, index) => (
          <div className="card sketch" key={index}>
            <div className="skeleton" style={{ height: 24, width: '40%', marginBottom: 16 }} />
            <div className="skeleton" style={{ height: 22, width: '85%', marginBottom: 10 }} />
            <div className="skeleton" style={{ height: 16, width: '95%', marginBottom: 8 }} />
            <div className="skeleton" style={{ height: 16, width: '70%' }} />
          </div>
        ))}
      </div>
    </main>
  );
}
