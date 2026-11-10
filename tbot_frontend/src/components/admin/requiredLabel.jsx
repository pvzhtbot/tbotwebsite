function RequiredLabel({ children }) {
  return (
    <span className="required-label">
      {children}
      <span className="required-label-asterisk"> *</span>
    </span>
  );
}

export default RequiredLabel;