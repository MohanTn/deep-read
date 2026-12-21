import styled from "styled-components";

export const Wrapper = styled.main`
  max-width: 760px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.space(12)} ${({ theme }) => theme.space(4)};
`;

export const AppTitle = styled.h1`
  margin: 0;
  font-size: 32px;
`;

export const Tagline = styled.p`
  color: ${({ theme }) => theme.colors.muted};
  margin-top: ${({ theme }) => theme.space(2)};
`;

export const Form = styled.form`
  display: flex;
  gap: ${({ theme }) => theme.space(2)};
  margin: ${({ theme }) => theme.space(8)} 0;
`;

export const TopicInput = styled.input`
  flex: 1;
  font: inherit;
  padding: ${({ theme }) => theme.space(3)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
`;

export const SubmitButton = styled.button`
  font: inherit;
  padding: ${({ theme }) => theme.space(3)} ${({ theme }) => theme.space(5)};
  border: none;
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.accent};
  color: ${({ theme }) => theme.colors.accentText};
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
  }
`;

export const SectionHeading = styled.h2`
  font-size: 18px;
`;

export const DocLink = styled.a`
  display: flex;
  justify-content: space-between;
  padding: ${({ theme }) => theme.space(3)} ${({ theme }) => theme.space(4)};
  margin-bottom: ${({ theme }) => theme.space(2)};
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
  &:hover {
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const Meta = styled.span`
  color: ${({ theme }) => theme.colors.muted};
  font-size: 13px;
`;

export const Draft = styled.div`
  padding: ${({ theme }) => theme.space(4)} ${({ theme }) => theme.space(8)};
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  margin-bottom: ${({ theme }) => theme.space(8)};
`;

export const ErrorText = styled.p`
  color: ${({ theme }) => theme.colors.danger};
  white-space: pre-wrap;
`;
