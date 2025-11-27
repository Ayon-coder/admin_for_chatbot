import os
import sys
from pathlib import Path
import PyPDF2
import google.generativeai as genai
from typing import Optional
from dotenv import load_dotenv


class TextCleaner:
    """Clean and process text from PDF or TXT files using Gemini API."""
    
    def __init__(self, api_key: str):
        """
        Initialize the TextCleaner with Gemini API.
        
        Args:
            api_key: Your Gemini API key
        """
        if not api_key:
            raise ValueError("API key cannot be empty")
        
        genai.configure(api_key=api_key)
        self.model = genai.GenerativeModel('gemini-2.0-flash')
    
    def extract_text_from_pdf(self, pdf_path: str) -> str:
        """
        Extract text from a PDF file.
        
        Args:
            pdf_path: Path to the PDF file
            
        Returns:
            Extracted text from the PDF
        """
        text = ""
        try:
            with open(pdf_path, 'rb') as file:
                pdf_reader = PyPDF2.PdfReader(file)
                for page in pdf_reader.pages:
                    text += page.extract_text()
            return text
        except Exception as e:
            print(f"Error reading PDF: {e}")
            return ""
    
    def extract_text_from_txt(self, txt_path: str) -> str:
        """
        Extract text from a TXT file.
        
        Args:
            txt_path: Path to the TXT file
            
        Returns:
            Text content from the file
        """
        try:
            with open(txt_path, 'r', encoding='utf-8') as file:
                return file.read()
        except Exception as e:
            print(f"Error reading TXT file: {e}")
            return ""
    
    def extract_text(self, file_path: str) -> str:
        """
        Extract text from either PDF or TXT file based on extension.
        
        Args:
            file_path: Path to the PDF or TXT file
            
        Returns:
            Extracted text
        """
        file_ext = Path(file_path).suffix.lower()
        
        if file_ext == '.pdf':
            return self.extract_text_from_pdf(file_path)
        elif file_ext == '.txt':
            return self.extract_text_from_txt(file_path)
        else:
            raise ValueError(f"Unsupported file format: {file_ext}")
    
    def clean_text(self, raw_text: str, custom_instructions: Optional[str] = None) -> str:
        """
        Clean and process text using Gemini API.
        
        Args:
            raw_text: The raw text to clean
            custom_instructions: Optional custom cleaning instructions
            
        Returns:
            Cleaned text
        """
        if not raw_text.strip():
            return ""
        
        # Default cleaning instructions
        default_prompt = """Please clean and process the following text:
1. Remove any special characters, extra whitespace, and formatting artifacts
2. Fix any OCR errors or garbled text
3. Remove headers, footers, page numbers if present
4. Organize content in a logical, readable format
5. Correct spelling and grammar
6. Remove redundant or duplicate content

Text to clean:
"""
        
        if custom_instructions:
            prompt = custom_instructions + "\n\nText to clean:\n" + raw_text
        else:
            prompt = default_prompt + raw_text
        
        try:
            response = self.model.generate_content(prompt)
            return response.text
        except Exception as e:
            print(f"Error calling Gemini API: {e}")
            return raw_text
    
    def process_file(self, file_path: str, output_path: Optional[str] = None, 
                     custom_instructions: Optional[str] = None) -> str:
        """
        Process a file: extract text and clean it.
        
        Args:
            file_path: Path to the input file (PDF or TXT)
            output_path: Optional path to save cleaned text (defaults to input_file_cleaned.txt)
            custom_instructions: Optional custom cleaning instructions
            
        Returns:
            Cleaned text
        """
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"File not found: {file_path}")
        
        print(f"Processing file: {file_path}")
        
        # Extract text
        print("Extracting text...")
        raw_text = self.extract_text(file_path)
        
        if not raw_text.strip():
            print("No text found in the file")
            return ""
        
        print(f"Extracted {len(raw_text)} characters")
        
        # Clean text
        print("Cleaning text with Gemini API...")
        cleaned_text = self.clean_text(raw_text, custom_instructions)
        
        # Save to file if output path specified
        if output_path is None:
            base_path = Path(file_path)
            output_path = base_path.parent / f"{base_path.stem}_cleaned.txt"
        
        try:
            with open(output_path, 'w', encoding='utf-8') as f:
                f.write(cleaned_text)
            print(f"Cleaned text saved to: {output_path}")
        except Exception as e:
            print(f"Error saving output file: {e}")
        
        return cleaned_text


def main():
    """Main function to demonstrate usage."""
    # Load API key from .env file
    load_dotenv()
    api_key = os.getenv('GEMINI_API_KEY')
    
    if not api_key:
        print("Error: GEMINI_API_KEY not found in .env file")
        sys.exit(1)
    
    # Initialize cleaner
    cleaner = TextCleaner(api_key)
    
    # Example usage - process a file
    if len(sys.argv) > 1:
        input_file = sys.argv[1]
        output_file = sys.argv[2] if len(sys.argv) > 2 else None
        custom_instructions = sys.argv[3] if len(sys.argv) > 3 else None
        
        try:
            cleaned_text = cleaner.process_file(input_file, output_file, custom_instructions)
            print("\nCleaned text preview (first 500 characters):")
            print(cleaned_text[:500])
        except Exception as e:
            print(f"Error: {e}")
    else:
        print("Usage: python text_cleaner.py <input_file> [output_file] [custom_instructions]")
        print("\nExample:")
        print("  python text_cleaner.py document.pdf")
        print("  python text_cleaner.py document.txt cleaned_document.txt")


if __name__ == "__main__":
    main()
