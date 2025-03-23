import React, { useState } from 'react';
import { Input, Select, TextArea } from './FormControls';
import Button from './Button';
import { 
  isReference,
  extractReferencePath,
} from '../utils/workflowUtils';
import './components.css';

interface ParameterEditorProps {
  parameterName: string;
  parameter: any;
  availableReferences?: string[];
  onChange: (name: string, value: any) => void;
  onRemove?: () => void;
}

/**
 * Component for editing workflow parameter inputs with support for 
 * both direct values and references with $ prefix
 */
const ParameterEditor: React.FC<ParameterEditorProps> = ({
  parameterName,
  parameter,
  availableReferences = [],
  onChange,
  onRemove
}) => {
  // Determine if the parameter is a reference or a value
  const isReferenceType = isReference(parameter);
  const [parameterType, setParameterType] = useState<'value' | 'reference'>(
    isReferenceType ? 'reference' : 'value'
  );
  
  const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newType = e.target.value as 'value' | 'reference';
    setParameterType(newType);
    
    // Create the appropriate parameter structure based on type
    if (newType === 'value') {
      onChange(parameterName, '');
    } else {
      // Use new $ reference format
      onChange(parameterName, '$');
    }
  };
  
  const handleValueChange = (value: any) => {
    onChange(parameterName, value);
  };
  
  const handleReferenceChange = (reference: string) => {
    // Make sure it starts with $
    if (!reference.startsWith('$')) {
      reference = '$' + reference;
    }
    
    onChange(parameterName, reference);
  };
  
  // Extract reference path from parameter if it's a reference
  const referencePath = isReferenceType ? 
    extractReferencePath(parameter as string) : '';
  
  return (
    <div className="parameter-editor">
      <div className="parameter-header">
        <Input
          label="Parameter Name"
          value={parameterName}
          onChange={(e) => {
            // Just trigger the onChange with the new name and same value
            onChange(e.target.value, parameter);
          }}
        />
        
        <Select
          label="Parameter Type"
          value={parameterType}
          options={[
            { value: 'value', label: 'Static Value' },
            { value: 'reference', label: 'Reference' }
          ]}
          onChange={handleTypeChange}
        />
        
        {onRemove && (
          <Button 
            variant="ghost" 
            onClick={onRemove}
            className="remove-parameter-btn"
          >
            Remove
          </Button>
        )}
      </div>
      
      <div className="parameter-content">
        {parameterType === 'value' ? (
          <TextArea
            label="Value (JSON)"
            value={typeof parameter === 'object' 
              ? JSON.stringify(parameter, null, 2) 
              : String(parameter || '')}
            onChange={(e) => {
              // Try to parse as JSON, fallback to string value
              try {
                const jsonValue = JSON.parse(e.target.value);
                handleValueChange(jsonValue);
              } catch {
                handleValueChange(e.target.value);
              }
            }}
          />
        ) : (
          <div className="reference-selector">
            {availableReferences.length > 0 ? (
              <Select
                label="Reference"
                value={referencePath}
                options={[
                  { value: '', label: 'Select a reference' },
                  ...availableReferences.map(ref => ({ value: ref, label: ref }))
                ]}
                onChange={(e) => handleReferenceChange(e.target.value)}
              />
            ) : (
              <Input
                label="Reference"
                value={referencePath}
                placeholder="e.g., args.inputName or tasks.taskId.output"
                onChange={(e) => handleReferenceChange(e.target.value)}
              />
            )}
            
            <div className="reference-help">
              <small>
                Format: <code>args.paramName</code> or <code>tasks.taskId.outputName</code>
                <br />
                Will be saved with $ prefix: <code>$args.paramName</code>
              </small>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ParameterEditor;