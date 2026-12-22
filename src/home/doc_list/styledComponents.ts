import styled from "styled-components";

export const Viewport = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
`;

export const Wrapper = styled.div`
  width: min(100%, 760px);
  margin: 0 auto;
  padding: 32px 48px;
`;

export const Heading = styled.h1`
  margin: 0 0 4px;
  font-size: 22px;
`;

export const Lede = styled.p`
  margin: 0 0 20px;
  color: ${({ theme }) => theme.colors.textFaint};
  font-size: 13px;
`;

export const FieldLabel = styled.div`
  margin: 16px 0 6px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 11px;
  font-weight: 600;
`;

export const Templates = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
`;

export const TemplateCard = styled.label<{ $selected: boolean }>`
  display: flex;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid ${({ theme, $selected }) => ($selected ? theme.colors.selectedBorder : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme, $selected }) => ($selected ? theme.colors.selectedBg : theme.colors.raisedBg)};
  cursor: pointer;
  &:hover {
    background: ${({ theme, $selected }) => ($selected ? theme.colors.selectedBg : theme.colors.raisedHover)};
  }
  input {
    margin: 3px 0 0;
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const TemplateName = styled.b`
  display: block;
  font-size: 13px;
`;

export const TemplateText = styled.span<{ $selected: boolean }>`
  display: block;
  color: ${({ theme, $selected }) => ($selected ? theme.colors.selectedText : theme.colors.textFaint)};
  font-size: 12px;
  line-height: 1.4;
`;

export const TopicRow = styled.form`
  display: flex;
  gap: 6px;
`;

export const TopicInput = styled.input`
  flex: 1;
  padding: 6px 8px;
  border: 1px solid ${({ theme }) => theme.colors.borderInput};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.raisedBg};
  font-size: 13px;
  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

export const Hint = styled.p`
  margin: 6px 0 0;
  color: ${({ theme }) => theme.colors.textFainter};
  font-size: 11px;
  code {
    padding: 0 3px;
    border-radius: ${({ theme }) => theme.radius};
    background: ${({ theme }) => theme.colors.insetBg2};
    font-family: ${({ theme }) => theme.fonts.mono};
  }
`;

export const ErrorText = styled.p`
  margin: 8px 0 0;
  color: ${({ theme }) => theme.colors.bad};
  font-size: 12px;
  white-space: pre-wrap;
`;

/** The document streaming in while it is generated, in a bordered box like a diagram. */
export const Draft = styled.div`
  margin-top: 12px;
  padding: 12px 20px;
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius};
`;

export const Meta = styled.p`
  margin: 0 0 8px;
  color: ${({ theme }) => theme.colors.textFaintest};
  font-size: 12px;
`;

export const DocTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  th {
    padding: 4px 8px;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
    color: ${({ theme }) => theme.colors.textFaint};
    font-size: 11px;
    font-weight: 600;
    text-align: left;
  }
  td {
    padding: 5px 8px;
    border-bottom: 1px solid ${({ theme }) => theme.colors.borderSoft};
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr:hover td,
  tbody tr:focus-visible td {
    outline: none;
    background: ${({ theme }) => theme.colors.raisedHover};
  }
`;

export const MutedCell = styled.td`
  && {
    color: ${({ theme }) => theme.colors.textFaintest};
    font-size: 12px;
  }
`;

export const FilterRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
`;

export const FilterButton = styled.button<{ $pressed: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px 2px 2px;
  border: 1px solid ${({ theme, $pressed }) => ($pressed ? theme.colors.accent : "transparent")};
  border-radius: ${({ theme }) => theme.radiusPop};
  background: ${({ theme, $pressed }) => ($pressed ? theme.colors.selectedBg : "transparent")};
  color: ${({ theme }) => theme.colors.text};
  font-size: 11px;
  cursor: pointer;
`;

export const FilterCount = styled.span`
  margin-left: auto;
  color: ${({ theme }) => theme.colors.textFaint};
  font-size: 12px;
`;

export const Empty = styled.p`
  color: ${({ theme }) => theme.colors.textFainter};
  font-size: 12px;
`;
