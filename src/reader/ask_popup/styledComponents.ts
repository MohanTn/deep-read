import styled from "styled-components";

export const Panel = styled.aside`
  position: fixed;
  top: ${({ theme }) => theme.space(16)};
  right: ${({ theme }) => theme.space(4)};
  bottom: ${({ theme }) => theme.space(4)};
  width: min(560px, calc(100vw - 32px));
  z-index: 30;
  display: flex;
  flex-direction: column;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  box-shadow: ${({ theme }) => theme.shadow};
  @media print {
    display: none;
  }
`;

export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: ${({ theme }) => theme.space(3)} ${({ theme }) => theme.space(4)};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
`;

export const Heading = styled.h2`
  margin: 0;
  font-size: 15px;
`;

export const Body = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: ${({ theme }) => theme.space(4)};
`;

export const Quote = styled.blockquote`
  margin: 0 0 ${({ theme }) => theme.space(4)};
  padding: ${({ theme }) => theme.space(2)} ${({ theme }) => theme.space(3)};
  background: ${({ theme }) => theme.colors.highlight};
  border-radius: ${({ theme }) => theme.radius};
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: 15px;
  max-height: 120px;
  overflow-y: auto;
`;

export const TurnBlock = styled.section`
  margin-bottom: ${({ theme }) => theme.space(4)};
  padding-bottom: ${({ theme }) => theme.space(2)};
  border-bottom: 1px dashed ${({ theme }) => theme.colors.border};
`;

export const Question = styled.p`
  margin: 0;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.accent};
`;

export const Muted = styled.p`
  color: ${({ theme }) => theme.colors.muted};
  font-size: 14px;
`;

export const ErrorText = styled.p`
  color: ${({ theme }) => theme.colors.danger};
  font-size: 14px;
  white-space: pre-wrap;
`;

export const Preview = styled.section`
  border: 2px solid ${({ theme }) => theme.colors.accent};
  border-radius: ${({ theme }) => theme.radius};
  padding: ${({ theme }) => theme.space(3)};
`;

export const PreviewHeading = styled.h3`
  margin: 0;
  font-size: 14px;
  color: ${({ theme }) => theme.colors.accent};
`;

export const Footer = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(3)} ${({ theme }) => theme.space(4)};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

export const Form = styled.form`
  display: flex;
  gap: ${({ theme }) => theme.space(2)};
`;

export const Input = styled.textarea`
  flex: 1;
  font: inherit;
  font-size: 14px;
  resize: none;
  min-height: 44px;
  padding: ${({ theme }) => theme.space(2)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
`;

export const Row = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.space(2)};
  justify-content: flex-end;
`;

export const Button = styled.button<{ $primary?: boolean }>`
  font: inherit;
  font-size: 14px;
  padding: ${({ theme }) => theme.space(2)} ${({ theme }) => theme.space(3)};
  border-radius: ${({ theme }) => theme.radius};
  border: 1px solid ${({ theme, $primary }) => ($primary ? theme.colors.accent : theme.colors.border)};
  background: ${({ theme, $primary }) => ($primary ? theme.colors.accent : theme.colors.surface)};
  color: ${({ theme, $primary }) => ($primary ? theme.colors.accentText : theme.colors.text)};
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;
